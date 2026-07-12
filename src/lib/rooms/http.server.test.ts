import { describe, expect, it } from "vitest";

import {
  InvalidRequestError,
  readJsonObject,
  roomErrorResponse,
} from "./http.server";
import { RoomServiceError } from "./service.server";

function streamingRequest(chunks: Uint8Array[]): Request {
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(chunk);
      controller.close();
    },
  });

  return new Request("http://localhost/api/rooms", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: stream,
    duplex: "half",
  } as RequestInit & { duplex: "half" });
}

describe("readJsonObject", () => {
  it("parses valid streamed JSON without Content-Length", async () => {
    const request = streamingRequest([
      new TextEncoder().encode('{"displayName":"Host"}'),
    ]);

    await expect(readJsonObject(request, ["displayName"])).resolves.toEqual({
      displayName: "Host",
    });
  });

  it("stops reading once a streamed body exceeds the byte limit", async () => {
    const request = streamingRequest([
      new Uint8Array(900).fill(65),
      new Uint8Array(200).fill(66),
    ]);

    await expect(readJsonObject(request, ["displayName"])).rejects.toBeInstanceOf(
      InvalidRequestError,
    );
  });

  it("rejects undeclared object keys", async () => {
    const request = new Request("http://localhost/api/rooms", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ displayName: "Host", extra: true }),
    });

    await expect(readJsonObject(request, ["displayName"])).rejects.toBeInstanceOf(
      InvalidRequestError,
    );
  });
});

describe("roomErrorResponse", () => {
  it.each([
    [new InvalidRequestError(), 400, "invalid_request"],
    [new RoomServiceError("NOT_AUTHORIZED"), 401, "not_authorized"],
    [new RoomServiceError("ROOM_UNAVAILABLE"), 404, "room_unavailable"],
    [new RoomServiceError("SERVICE_UNAVAILABLE"), 503, "service_unavailable"],
  ])("maps errors to sanitized responses", async (error, status, code) => {
    const response = roomErrorResponse(error);
    expect(response.status).toBe(status);
    await expect(response.json()).resolves.toMatchObject({
      error: { code },
    });
  });
});
