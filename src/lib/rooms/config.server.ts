import "server-only";

type EnvironmentName = "development" | "test" | "production";

type EnvironmentInput = Record<string, string | undefined>;

export interface RedisServerConfig {
  url: string;
  token: string;
}

export interface LiveKitServerConfig {
  url: string;
  apiKey: string;
  apiSecret: string;
}

export interface ServerConfig {
  environment: EnvironmentName;
  appNamespace: string;
  allowInMemoryRooms: boolean;
  roomTtlSeconds: number;
  redis: RedisServerConfig | null;
  liveKit: LiveKitServerConfig | null;
}

export class ServerConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ServerConfigError";
  }
}

const NAMESPACE_PATTERN = /^[a-z0-9][a-z0-9_-]{2,63}$/;
const DEFAULT_ROOM_TTL_SECONDS = 60 * 60;
const MIN_ROOM_TTL_SECONDS = 60;
const MAX_ROOM_TTL_SECONDS = 24 * 60 * 60;

function optionalValue(value: string | undefined): string | null {
  const normalized = value?.trim();
  return normalized ? normalized : null;
}

function requireValue(
  env: EnvironmentInput,
  name: string,
  message = `${name} is required.`,
): string {
  const value = optionalValue(env[name]);
  if (!value) {
    throw new ServerConfigError(message);
  }
  return value;
}

function parseEnvironment(value: string | undefined): EnvironmentName {
  if (value === undefined) {
    return "development";
  }

  if (value === "production" || value === "test" || value === "development") {
    return value;
  }

  throw new ServerConfigError(
    "NODE_ENV must be production, development, or test.",
  );
}

function parseBoolean(value: string | undefined, name: string): boolean {
  if (value === "true") return true;
  if (value === "false") return false;
  throw new ServerConfigError(`${name} must be explicitly true or false.`);
}

function parseRoomTtl(value: string | undefined): number {
  if (!optionalValue(value)) return DEFAULT_ROOM_TTL_SECONDS;

  const seconds = Number(value);
  if (
    !Number.isInteger(seconds) ||
    seconds < MIN_ROOM_TTL_SECONDS ||
    seconds > MAX_ROOM_TTL_SECONDS
  ) {
    throw new ServerConfigError(
      `ROOM_TTL_SECONDS must be an integer from ${MIN_ROOM_TTL_SECONDS} to ${MAX_ROOM_TTL_SECONDS}.`,
    );
  }
  return seconds;
}

function validateUrl(value: string, protocol: "https:" | "wss:", name: string) {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new ServerConfigError(`${name} must be a valid ${protocol} URL.`);
  }

  if (parsed.protocol !== protocol || !parsed.hostname) {
    throw new ServerConfigError(`${name} must be a valid ${protocol} URL.`);
  }
}

function parseRedis(env: EnvironmentInput): RedisServerConfig | null {
  const url = optionalValue(env.UPSTASH_REDIS_REST_URL);
  const token = optionalValue(env.UPSTASH_REDIS_REST_TOKEN);

  if (!url && !token) return null;
  if (!url || !token) {
    throw new ServerConfigError("Complete shared-state settings are required.");
  }
  validateUrl(url, "https:", "UPSTASH_REDIS_REST_URL");
  if (token.length < 16) {
    throw new ServerConfigError("UPSTASH_REDIS_REST_TOKEN is invalid.");
  }
  return { url, token };
}

function parseLiveKit(env: EnvironmentInput): LiveKitServerConfig | null {
  const url = optionalValue(env.NEXT_PUBLIC_LIVEKIT_URL);
  const apiKey = optionalValue(env.LIVEKIT_API_KEY);
  const apiSecret = optionalValue(env.LIVEKIT_API_SECRET);

  if (!url && !apiKey && !apiSecret) return null;
  if (!url || !apiKey || !apiSecret) {
    throw new ServerConfigError("Complete real-time server settings are required.");
  }
  validateUrl(url, "wss:", "NEXT_PUBLIC_LIVEKIT_URL");
  if (apiKey.length < 3 || apiSecret.length < 16) {
    throw new ServerConfigError("Real-time server credentials are invalid.");
  }
  return { url, apiKey, apiSecret };
}

export function parseServerConfig(env: EnvironmentInput): ServerConfig {
  const environment = parseEnvironment(env.NODE_ENV);
  const appNamespace = requireValue(env, "APP_NAMESPACE");
  if (!NAMESPACE_PATTERN.test(appNamespace)) {
    throw new ServerConfigError(
      "APP_NAMESPACE must contain 3-64 lowercase letters, digits, hyphens, or underscores.",
    );
  }

  const allowInMemoryRooms = parseBoolean(
    env.ALLOW_IN_MEMORY_ROOMS,
    "ALLOW_IN_MEMORY_ROOMS",
  );
  const redis = parseRedis(env);
  const liveKit = parseLiveKit(env);

  if (environment === "production") {
    if (allowInMemoryRooms) {
      throw new ServerConfigError(
        "In-memory room storage is not allowed in production.",
      );
    }
    if (!redis) {
      throw new ServerConfigError(
        "Production requires complete shared-state settings.",
      );
    }
    if (!liveKit) {
      throw new ServerConfigError(
        "Production requires complete real-time server settings.",
      );
    }
  } else if (!allowInMemoryRooms && !redis) {
    throw new ServerConfigError(
      "Development and test must explicitly allow in-memory rooms or configure shared state.",
    );
  }

  return {
    environment,
    appNamespace,
    allowInMemoryRooms,
    roomTtlSeconds: parseRoomTtl(env.ROOM_TTL_SECONDS),
    redis,
    liveKit,
  };
}

let cachedConfig: ServerConfig | undefined;

export function getServerConfig(): ServerConfig {
  cachedConfig ??= parseServerConfig(process.env);
  return cachedConfig;
}
