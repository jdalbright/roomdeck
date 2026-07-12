import { beforeEach, describe, expect, it, vi } from "vitest";

import { RoomServiceError } from "@/lib/rooms/service.server";

const roomService = vi.hoisted(() => ({
  createRoom: vi.fn(),
  joinRoom: vi.fn(),
  readRoom: vi.fn(),
  closeRoom: vi.fn(),
}));

vi.mock("@/lib/rooms/runtime.server", () => ({
  getRoomService: () => roomService,
}));

import { DELETE, GET } from "@/app/api/rooms/[code]/route";
import { POST as createRoom } from "@/app/api/rooms/route";
import { POST as joinRoom } from "@/app/api/rooms/join/route";

const publicRoom = {
  code: "HK7M2Q",
  status: "open" as const,
  createdAt: "2027-01-15T08:00:00.000Z",
  expiresAt: "2027-01-15T09:00:00.000Z",
  participantCount: 1,
  participants: [
    {
      id: "participant-1",
      displayName: "Host",
      role: "host" as const,
      joinedAt: "2027-01-15T08:00:00.000Z",
    },
  ],
};

function jsonRequest(path: string, body: unknown): Request {
  return new Request(`http://localhost${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("room route handlers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    roomService.createRoom.mockResolvedValue({
      room: publicRoom,
      participant: publicRoom.participants[0],
      hostCredential: "H".repeat(43),
      sessionToken: "S".repeat(43),
    });
    roomService.joinRoom.mockResolvedValue({
      room: { ...publicRoom, participantCount: 2 },
      participant: {
        id: "participant-2",
        displayName: "Guest",
        role: "participant",
        joinedAt: "2027-01-15T08:01:00.000Z",
      },
      sessionToken: "G".repeat(43),
    });
    roomService.readRoom.mockResolvedValue(publicRoom);
    roomService.closeRoom.mockResolvedValue(undefined);
  });

  it("wires create requests to the room service", async () => {
    const response = await createRoom(
      jsonRequest("/api/rooms", { displayName: "Host" }),
    );

    expect(response.status).toBe(201);
    expect(roomService.createRoom).toHaveBeenCalledWith({ displayName: "Host" });
    await expect(response.json()).resolves.toMatchObject({
      room: { code: "HK7M2Q" },
      participant: { role: "host" },
    });
  });

  it("wires join requests to the room service", async () => {
    const response = await joinRoom(
      jsonRequest("/api/rooms/join", {
        code: "hk-7m 2q",
        displayName: "Guest",
      }),
    );

    expect(response.status).toBe(201);
    expect(roomService.joinRoom).toHaveBeenCalledWith({
      code: "hk-7m 2q",
      displayName: "Guest",
    });
  });

  it("passes bearer authorization to an authorized room read", async () => {
    const token = "T".repeat(43);
    const response = await GET(
      new Request("http://localhost/api/rooms/HK7M2Q", {
        headers: { authorization: `Bearer ${token}` },
      }),
      { params: Promise.resolve({ code: "HK7M2Q" }) },
    );

    expect(response.status).toBe(200);
    expect(roomService.readRoom).toHaveBeenCalledWith("HK7M2Q", token);
  });

  it("passes the host capability to room closure", async () => {
    const credential = "C".repeat(43);
    const response = await DELETE(
      new Request("http://localhost/api/rooms/HK7M2Q", {
        method: "DELETE",
        headers: { "x-room-host-credential": credential },
      }),
      { params: Promise.resolve({ code: "HK7M2Q" }) },
    );

    expect(response.status).toBe(200);
    expect(roomService.closeRoom).toHaveBeenCalledWith("HK7M2Q", credential);
    await expect(response.json()).resolves.toEqual({ closed: true });
  });

  it("rejects invalid create payloads before calling the service", async () => {
    const response = await createRoom(
      jsonRequest("/api/rooms", { displayName: "Host", extra: true }),
    );

    expect(response.status).toBe(400);
    expect(roomService.createRoom).not.toHaveBeenCalled();
  });

  it("maps service failures through the actual route boundary", async () => {
    roomService.readRoom.mockRejectedValue(
      new RoomServiceError("ROOM_UNAVAILABLE"),
    );

    const response = await GET(
      new Request("http://localhost/api/rooms/HK7M2Q", {
        headers: { authorization: `Bearer ${"T".repeat(43)}` },
      }),
      { params: Promise.resolve({ code: "HK7M2Q" }) },
    );

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({
      error: {
        code: "room_unavailable",
        message: "Room is not available.",
      },
    });
  });
});
