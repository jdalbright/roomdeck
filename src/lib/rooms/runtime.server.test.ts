import { afterEach, describe, expect, it, vi } from "vitest";

import { InMemoryRoomRepository } from "./repository.server";

const runtimeGlobals = globalThis as typeof globalThis & {
  roomDeckService?: unknown;
  roomDeckLiveKitTokenIssuer?: unknown;
  roomDeckTeardownTimer?: ReturnType<typeof setInterval>;
};

afterEach(() => {
  if (runtimeGlobals.roomDeckTeardownTimer) {
    clearInterval(runtimeGlobals.roomDeckTeardownTimer);
  }
  delete runtimeGlobals.roomDeckTeardownTimer;
  delete runtimeGlobals.roomDeckService;
  delete runtimeGlobals.roomDeckLiveKitTokenIssuer;
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.useRealTimers();
  vi.resetModules();
});

describe("room runtime", () => {
  it("initializes one service and automatically tears expired rooms down", async () => {
    vi.useFakeTimers();
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("APP_NAMESPACE", "roomdeck-runtime-test");
    vi.stubEnv("ALLOW_IN_MEMORY_ROOMS", "true");
    vi.stubEnv("ROOM_TTL_SECONDS", "60");

    const teardown = vi.spyOn(
      InMemoryRoomRepository.prototype,
      "teardownExpired",
    );
    const { getRoomService } = await import("./runtime.server");

    const first = getRoomService();
    const second = getRoomService();

    expect(second).toBe(first);
    expect(runtimeGlobals.roomDeckTeardownTimer).toBeDefined();
    expect(vi.getTimerCount()).toBe(1);

    await vi.advanceTimersByTimeAsync(60_000);
    expect(teardown).toHaveBeenCalledTimes(1);
  });

  it("fails closed when local LiveKit token settings are missing", async () => {
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("APP_NAMESPACE", "roomdeck-runtime-test");
    vi.stubEnv("ALLOW_IN_MEMORY_ROOMS", "true");
    vi.stubEnv("NEXT_PUBLIC_LIVEKIT_URL", "");
    vi.stubEnv("LIVEKIT_API_KEY", "");
    vi.stubEnv("LIVEKIT_API_SECRET", "");

    const { getLiveKitTokenIssuer } = await import("./runtime.server");

    expect(() => getLiveKitTokenIssuer()).toThrowError(
      expect.objectContaining({ code: "SERVICE_UNAVAILABLE" }),
    );
    expect(runtimeGlobals.roomDeckLiveKitTokenIssuer).toBeUndefined();
  });
});
