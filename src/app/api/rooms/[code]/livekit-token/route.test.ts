import { beforeEach, describe, expect, it, vi } from "vitest";

import { RoomServiceError } from "@/lib/rooms/service.server";

const runtime = vi.hoisted(() => ({
  authorizeParticipantSession: vi.fn(),
  issue: vi.fn(),
}));

vi.mock("@/lib/rooms/runtime.server", () => ({
  getRoomService: () => ({
    authorizeParticipantSession: runtime.authorizeParticipantSession,
  }),
  getLiveKitTokenIssuer: () => ({ issue: runtime.issue }),
}));

import { POST } from "./route";

const authorization = {
  room: {
    code: "HK7M2Q",
    status: "open" as const,
    createdAt: "2027-01-15T08:00:00.000Z",
    expiresAt: "2027-01-15T09:00:00.000Z",
    participantCount: 1,
    participants: [],
  },
  participant: {
    id: "opaque-participant-id",
    displayName: "Host",
    role: "host" as const,
    joinedAt: "2027-01-15T08:00:00.000Z",
  },
};

function tokenRequest(token = "T".repeat(43)): Request {
  return new Request("http://localhost/api/rooms/HK7M2Q/livekit-token", {
    method: "POST",
    headers: { authorization: `Bearer ${token}` },
  });
}

describe("participant LiveKit token route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    runtime.authorizeParticipantSession.mockResolvedValue(authorization);
    runtime.issue.mockResolvedValue({
      url: "wss://livekit.example.test",
      token: "signed-participant-token",
      ttlSeconds: 300,
    });
  });

  it("wires a bearer-authenticated participant session to token issuance", async () => {
    const sessionToken = "S".repeat(43);
    const response = await POST(tokenRequest(sessionToken), {
      params: Promise.resolve({ code: "HK7M2Q" }),
    });

    expect(response.status).toBe(200);
    expect(runtime.authorizeParticipantSession).toHaveBeenCalledWith(
      "HK7M2Q",
      sessionToken,
    );
    expect(runtime.issue).toHaveBeenCalledWith(authorization);
    await expect(response.json()).resolves.toEqual({
      url: "wss://livekit.example.test",
      token: "signed-participant-token",
      ttlSeconds: 300,
    });
  });

  it("rejects a malformed or missing participant session without issuing", async () => {
    const response = await POST(tokenRequest("not-a-session"), {
      params: Promise.resolve({ code: "HK7M2Q" }),
    });

    expect(response.status).toBe(401);
    expect(runtime.authorizeParticipantSession).not.toHaveBeenCalled();
    expect(runtime.issue).not.toHaveBeenCalled();
    await expect(response.json()).resolves.toEqual({
      error: {
        code: "not_authorized",
        message: "Room authorization failed.",
      },
    });
  });

  it.each([
    ["NOT_AUTHORIZED", 401, "not_authorized"],
    ["ROOM_UNAVAILABLE", 404, "room_unavailable"],
  ] as const)(
    "sanitizes %s participant-session failures",
    async (serviceCode, status, responseCode) => {
      runtime.authorizeParticipantSession.mockRejectedValue(
        new RoomServiceError(serviceCode),
      );

      const response = await POST(tokenRequest(), {
        params: Promise.resolve({ code: "HK7M2Q" }),
      });

      expect(response.status).toBe(status);
      expect(runtime.issue).not.toHaveBeenCalled();
      await expect(response.json()).resolves.toMatchObject({
        error: { code: responseCode },
      });
    },
  );

  it("sanitizes missing LiveKit configuration as 503 without secret leakage", async () => {
    runtime.issue.mockRejectedValue(
      new RoomServiceError("SERVICE_UNAVAILABLE"),
    );

    const response = await POST(tokenRequest(), {
      params: Promise.resolve({ code: "HK7M2Q" }),
    });
    const text = await response.text();

    expect(response.status).toBe(503);
    expect(text).toBe(
      JSON.stringify({
        error: {
          code: "service_unavailable",
          message: "Room service is unavailable.",
        },
      }),
    );
    expect(text).not.toMatch(/LIVEKIT|api.?key|secret|wss:\/\//i);
  });
});
