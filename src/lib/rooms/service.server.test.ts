import { describe, expect, it } from "vitest";

import { InMemoryRoomRepository } from "./repository.server";
import { RoomService, RoomServiceError } from "./service.server";

function makeHarness(options?: { ttlSeconds?: number }) {
  let now = 1_800_000_000_000;
  let capabilityCounter = 0;
  let participantCounter = 0;
  const repository = new InMemoryRoomRepository({
    namespace: "roomdeck-test",
    now: () => now,
  });
  const service = new RoomService(repository, {
    ttlSeconds: options?.ttlSeconds ?? 60,
    now: () => now,
    generateCode: () => "HK7M2Q",
    generateCapability: () =>
      Buffer.alloc(32, ++capabilityCounter).toString("base64url"),
    generateParticipantId: () => `participant-${++participantCounter}`,
  });

  return {
    repository,
    service,
    advance(milliseconds: number) {
      now += milliseconds;
    },
  };
}

async function expectRoomError(
  operation: Promise<unknown>,
  code: RoomServiceError["code"],
) {
  await expect(operation).rejects.toMatchObject({ code });
}

describe("RoomService authorization", () => {
  it("separates host credentials from seat session tokens", async () => {
    const { service } = makeHarness();
    const created = await service.createRoom({ displayName: "Host" });

    await expectRoomError(
      service.readRoom(created.room.code, "wrong-session"),
      "NOT_AUTHORIZED",
    );
    await expectRoomError(
      service.closeRoom(created.room.code, created.sessionToken),
      "NOT_AUTHORIZED",
    );

    const readable = await service.readRoom(
      created.room.code,
      created.sessionToken,
    );
    expect(readable.code).toBe(created.room.code);

    await service.closeRoom(created.room.code, created.hostCredential);
    await expectRoomError(
      service.readRoom(created.room.code, created.sessionToken),
      "ROOM_UNAVAILABLE",
    );
  });

  it("normalizes a join code before repository lookup", async () => {
    const { service } = makeHarness();
    const created = await service.createRoom({ displayName: "Host" });
    const joined = await service.joinRoom({
      code: " hk-7m 2q ",
      displayName: "Guest",
    });

    expect(joined.room.code).toBe(created.room.code);
    expect(joined.room.participantCount).toBe(2);
    expect(joined.participant.role).toBe("participant");
  });

  it("binds each valid session to only its own participant and public room", async () => {
    const { service } = makeHarness();
    const created = await service.createRoom({ displayName: "Host" });
    const joined = await service.joinRoom({
      code: created.room.code,
      displayName: "Guest",
    });

    const hostAuthorization = await service.authorizeParticipantSession(
      created.room.code,
      created.sessionToken,
    );
    const guestAuthorization = await service.authorizeParticipantSession(
      created.room.code,
      joined.sessionToken,
    );

    expect(hostAuthorization.participant).toEqual(created.participant);
    expect(guestAuthorization.participant).toEqual(joined.participant);
    expect(hostAuthorization.room).toEqual(guestAuthorization.room);
    expect(hostAuthorization.participant.id).not.toBe(
      guestAuthorization.participant.id,
    );
  });

  it("rejects a valid session capability when it belongs to another room", async () => {
    let codeCounter = 0;
    const repository = new InMemoryRoomRepository({
      namespace: "roomdeck-binding-test",
    });
    const service = new RoomService(repository, {
      ttlSeconds: 60,
      generateCode: () => (codeCounter++ === 0 ? "HK7M2Q" : "NP8R4W"),
    });
    const first = await service.createRoom({ displayName: "First Host" });
    const second = await service.createRoom({ displayName: "Second Host" });

    await expectRoomError(
      service.authorizeParticipantSession(
        second.room.code,
        first.sessionToken,
      ),
      "NOT_AUTHORIZED",
    );
  });

  it("returns authorization data without credentials, tokens, or hashes", async () => {
    const { service } = makeHarness();
    const created = await service.createRoom({ displayName: "Host" });
    const authorization = await service.authorizeParticipantSession(
      created.room.code,
      created.sessionToken,
    );
    const publicText = JSON.stringify(authorization);

    expect(publicText).not.toContain(created.hostCredential);
    expect(publicText).not.toContain(created.sessionToken);
    expect(publicText).not.toMatch(/credential|token|hash/i);
    expect(Object.keys(authorization).sort()).toEqual(["participant", "room"]);
    expect(Object.keys(authorization.room).sort()).toEqual([
      "code",
      "createdAt",
      "expiresAt",
      "participantCount",
      "participants",
      "status",
    ]);
  });
});

describe("InMemoryRoomRepository lifetime", () => {
  it("expires rooms at the fixed TTL and tears records down", async () => {
    const { advance, repository, service } = makeHarness({ ttlSeconds: 2 });
    const first = await service.createRoom({ displayName: "Host" });

    advance(2_000);
    expect(repository.teardownExpired()).toBe(1);
    await expectRoomError(
      service.readRoom(first.room.code, first.sessionToken),
      "ROOM_UNAVAILABLE",
    );
    expect(repository.size).toBe(0);
  });

  it("deletes all session and participant state when a host closes a room", async () => {
    const { repository, service } = makeHarness();
    const created = await service.createRoom({ displayName: "Host" });
    const joined = await service.joinRoom({
      code: created.room.code,
      displayName: "Guest",
    });

    await service.closeRoom(created.room.code, created.hostCredential);

    expect(repository.size).toBe(0);
    await expectRoomError(
      service.readRoom(created.room.code, joined.sessionToken),
      "ROOM_UNAVAILABLE",
    );
  });
});

describe("RoomService capacity and collisions", () => {
  it("rejects joins after the maximum participant capacity", async () => {
    const { service } = makeHarness();
    const created = await service.createRoom({ displayName: "Host" });

    for (let index = 1; index < 16; index += 1) {
      await service.joinRoom({
        code: created.room.code,
        displayName: `Guest ${index}`,
      });
    }

    await expectRoomError(
      service.joinRoom({
        code: created.room.code,
        displayName: "Guest 16",
      }),
      "ROOM_UNAVAILABLE",
    );
  });

  it("fails closed after exhausting room-code collision retries", async () => {
    const { service } = makeHarness();
    await service.createRoom({ displayName: "First Host" });

    await expectRoomError(
      service.createRoom({ displayName: "Second Host" }),
      "SERVICE_UNAVAILABLE",
    );
  });
});
