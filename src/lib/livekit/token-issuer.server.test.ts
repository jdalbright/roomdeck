import { describe, expect, it, vi } from "vitest";
import { TokenVerifier } from "livekit-server-sdk";

import type { AuthorizedParticipantSession } from "@/lib/rooms/contracts";
import {
  LIVEKIT_TOKEN_TTL_SECONDS,
  LiveKitTokenIssuer,
} from "./token-issuer.server";

const API_KEY = "local-test-key";
const API_SECRET = "local-test-secret-value-32-bytes";

const authorization: AuthorizedParticipantSession = {
  room: {
    code: "HK7M2Q",
    status: "open",
    createdAt: "2027-01-15T08:00:00.000Z",
    expiresAt: "2027-01-15T09:00:00.000Z",
    participantCount: 1,
    participants: [
      {
        id: "opaque_participant_id",
        displayName: "Local Host",
        role: "host",
        joinedAt: "2027-01-15T08:00:00.000Z",
      },
    ],
  },
  participant: {
    id: "opaque_participant_id",
    displayName: "Local Host",
    role: "host",
    joinedAt: "2027-01-15T08:00:00.000Z",
  },
};

describe("LiveKitTokenIssuer", () => {
  it("issues a five-minute token bound to the authorized participant and neutral room", async () => {
    const issuer = new LiveKitTokenIssuer({
      namespace: "roomdeck-test",
      liveKit: {
        url: "wss://livekit.example.test",
        apiKey: API_KEY,
        apiSecret: API_SECRET,
      },
    });

    const issued = await issuer.issue(authorization);
    const claims = await new TokenVerifier(API_KEY, API_SECRET).verify(issued.token);

    expect(issued).toMatchObject({
      url: "wss://livekit.example.test",
      ttlSeconds: LIVEKIT_TOKEN_TTL_SECONDS,
    });
    expect(claims.sub).toBe(authorization.participant.id);
    expect(claims.name).toBe(authorization.participant.displayName);
    expect(claims.video).toEqual({
      roomJoin: true,
      room: "roomdeck:roomdeck-test:room:HK7M2Q",
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
    });
    expect((claims.exp ?? 0) - (claims.nbf ?? 0)).toBe(
      LIVEKIT_TOKEN_TTL_SECONDS,
    );
  });

  it("does not grant room creation, administration, listing, or recording", async () => {
    const issuer = new LiveKitTokenIssuer({
      namespace: "roomdeck-test",
      liveKit: {
        url: "wss://livekit.example.test",
        apiKey: API_KEY,
        apiSecret: API_SECRET,
      },
    });

    const claims = await new TokenVerifier(API_KEY, API_SECRET).verify(
      (await issuer.issue(authorization)).token,
    );

    expect(claims.video?.roomCreate).toBeUndefined();
    expect(claims.video?.roomAdmin).toBeUndefined();
    expect(claims.video?.roomList).toBeUndefined();
    expect(claims.video?.roomRecord).toBeUndefined();
  });

  it("returns no API credentials and does not log token or secret", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const issuer = new LiveKitTokenIssuer({
      namespace: "roomdeck-test",
      liveKit: {
        url: "wss://livekit.example.test",
        apiKey: API_KEY,
        apiSecret: API_SECRET,
      },
    });

    const issued = await issuer.issue(authorization);
    const serialized = JSON.stringify(issued);

    expect(Object.keys(issued).sort()).toEqual(["token", "ttlSeconds", "url"]);
    expect(serialized).not.toContain(API_KEY);
    expect(serialized).not.toContain(API_SECRET);
    expect(log).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });
});
