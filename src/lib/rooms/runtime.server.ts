import "server-only";

import { LiveKitTokenIssuer } from "@/lib/livekit/token-issuer.server";

import { getServerConfig } from "./config.server";
import { InMemoryRoomRepository } from "./repository.server";
import { RoomService, RoomServiceError } from "./service.server";

const globalRooms = globalThis as typeof globalThis & {
  roomDeckService?: RoomService;
  roomDeckLiveKitTokenIssuer?: LiveKitTokenIssuer;
  roomDeckTeardownTimer?: ReturnType<typeof setInterval>;
};

export function getRoomService(): RoomService {
  const config = getServerConfig();

  // Phase 3A intentionally has no Redis adapter. A shared-state configuration
  // never silently falls back to process memory.
  if (!config.allowInMemoryRooms) {
    throw new RoomServiceError("SERVICE_UNAVAILABLE");
  }

  if (!globalRooms.roomDeckService) {
    const repository = new InMemoryRoomRepository({
      namespace: config.appNamespace,
    });
    globalRooms.roomDeckService = new RoomService(repository, {
      ttlSeconds: config.roomTtlSeconds,
    });

    const teardownIntervalMilliseconds = Math.min(
      config.roomTtlSeconds * 1_000,
      60_000,
    );
    globalRooms.roomDeckTeardownTimer = setInterval(
      () => repository.teardownExpired(),
      teardownIntervalMilliseconds,
    );
    globalRooms.roomDeckTeardownTimer.unref?.();
  }

  return globalRooms.roomDeckService;
}

export function getLiveKitTokenIssuer(): LiveKitTokenIssuer {
  const config = getServerConfig();
  if (!config.liveKit) {
    throw new RoomServiceError("SERVICE_UNAVAILABLE");
  }

  globalRooms.roomDeckLiveKitTokenIssuer ??= new LiveKitTokenIssuer({
    namespace: config.appNamespace,
    liveKit: config.liveKit,
  });
  return globalRooms.roomDeckLiveKitTokenIssuer;
}
