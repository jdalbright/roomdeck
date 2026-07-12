import { describe, expect, it } from "vitest";

import { parseServerConfig, ServerConfigError } from "./config.server";

const completeProductionEnv = {
  NODE_ENV: "production",
  APP_NAMESPACE: "roomdeck-production",
  ALLOW_IN_MEMORY_ROOMS: "false",
  NEXT_PUBLIC_LIVEKIT_URL: "wss://livekit.example.test",
  LIVEKIT_API_KEY: "test-api-key",
  LIVEKIT_API_SECRET: "test-livekit-secret-value",
  UPSTASH_REDIS_REST_URL: "https://redis.example.test",
  UPSTASH_REDIS_REST_TOKEN: "test-redis-token-value",
};

describe("parseServerConfig", () => {
  it("rejects unsupported NODE_ENV values instead of failing open", () => {
    expect(() =>
      parseServerConfig({
        NODE_ENV: "prodution",
        APP_NAMESPACE: "roomdeck-test",
        ALLOW_IN_MEMORY_ROOMS: "true",
      }),
    ).toThrow("NODE_ENV must be production, development, or test.");
  });

  it("allows in-memory rooms only when development or test explicitly opts in", () => {
    const config = parseServerConfig({
      NODE_ENV: "test",
      APP_NAMESPACE: "roomdeck-test",
      ALLOW_IN_MEMORY_ROOMS: "true",
      ROOM_TTL_SECONDS: "120",
    });

    expect(config.allowInMemoryRooms).toBe(true);
    expect(config.roomTtlSeconds).toBe(120);
    expect(config.redis).toBeNull();
    expect(config.liveKit).toBeNull();
  });

  it("rejects missing namespace and implicit in-memory fallback", () => {
    expect(() =>
      parseServerConfig({ NODE_ENV: "development" }),
    ).toThrow(ServerConfigError);

    expect(() =>
      parseServerConfig({
        NODE_ENV: "development",
        APP_NAMESPACE: "roomdeck-dev",
      }),
    ).toThrow(/explicitly true or false/i);
  });

  it("rejects incomplete real-time settings in local mode", () => {
    expect(() =>
      parseServerConfig({
        NODE_ENV: "test",
        APP_NAMESPACE: "roomdeck-test",
        ALLOW_IN_MEMORY_ROOMS: "true",
        NEXT_PUBLIC_LIVEKIT_URL: "wss://livekit.example.test",
      }),
    ).toThrow(/complete real-time server settings/i);
  });

  it.each([
    "NEXT_PUBLIC_LIVEKIT_URL",
    "LIVEKIT_API_KEY",
    "LIVEKIT_API_SECRET",
    "UPSTASH_REDIS_REST_URL",
    "UPSTASH_REDIS_REST_TOKEN",
  ] as const)("fails closed in production when %s is missing", (key) => {
    const env = { ...completeProductionEnv };
    delete env[key];

    expect(() => parseServerConfig(env)).toThrow(ServerConfigError);
  });

  it("rejects an in-memory production override", () => {
    expect(() =>
      parseServerConfig({
        ...completeProductionEnv,
        ALLOW_IN_MEMORY_ROOMS: "true",
      }),
    ).toThrow(/production/i);
  });

  it("accepts complete production provider settings without exposing defaults", () => {
    const config = parseServerConfig(completeProductionEnv);

    expect(config.allowInMemoryRooms).toBe(false);
    expect(config.appNamespace).toBe("roomdeck-production");
    expect(config.liveKit?.url).toBe("wss://livekit.example.test");
    expect(config.redis?.url).toBe("https://redis.example.test");
  });
});
