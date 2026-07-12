import "server-only";

import { ServerConfigError } from "./config.server";
import { RoomServiceError } from "./service.server";

const MAX_JSON_BODY_BYTES = 1_024;
const JSON_CONTENT_TYPE = /^application\/json(?:\s*;|$)/iu;

async function readBodyWithLimit(
  request: Request,
  maximumBytes: number,
): Promise<string> {
  if (!request.body) throw new InvalidRequestError();

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let receivedBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      receivedBytes += value.byteLength;
      if (receivedBytes > maximumBytes) {
        await reader.cancel();
        throw new InvalidRequestError();
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  if (receivedBytes === 0) throw new InvalidRequestError();

  const body = new Uint8Array(receivedBytes);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return new TextDecoder("utf-8", { fatal: true }).decode(body);
}

export class InvalidRequestError extends Error {
  constructor() {
    super("Invalid request");
    this.name = "InvalidRequestError";
  }
}

export async function readJsonObject(
  request: Request,
  allowedKeys: readonly string[],
): Promise<Record<string, unknown>> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!JSON_CONTENT_TYPE.test(contentType)) throw new InvalidRequestError();

  const contentLength = request.headers.get("content-length");
  if (contentLength !== null) {
    const declaredLength = Number(contentLength);
    if (
      !Number.isInteger(declaredLength) ||
      declaredLength < 1 ||
      declaredLength > MAX_JSON_BODY_BYTES
    ) {
      throw new InvalidRequestError();
    }
  }

  let text: string;
  try {
    text = await readBodyWithLimit(request, MAX_JSON_BODY_BYTES);
  } catch {
    throw new InvalidRequestError();
  }

  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new InvalidRequestError();
  }

  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new InvalidRequestError();
  }

  const record = value as Record<string, unknown>;
  if (Object.keys(record).some((key) => !allowedKeys.includes(key))) {
    throw new InvalidRequestError();
  }
  return record;
}

export function readBearerToken(request: Request): string {
  const authorization = request.headers.get("authorization") ?? "";
  const match = /^Bearer ([A-Za-z0-9_-]{43})$/u.exec(authorization);
  if (!match) throw new RoomServiceError("NOT_AUTHORIZED");
  return match[1];
}

export function readHostCredential(request: Request): string {
  const credential = request.headers.get("x-room-host-credential") ?? "";
  if (!/^[A-Za-z0-9_-]{43}$/u.test(credential)) {
    throw new RoomServiceError("NOT_AUTHORIZED");
  }
  return credential;
}

export function jsonResponse(data: unknown, status = 200): Response {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}

export function roomErrorResponse(error: unknown): Response {
  if (
    error instanceof InvalidRequestError ||
    (error instanceof RoomServiceError && error.code === "INVALID_INPUT")
  ) {
    return jsonResponse(
      {
        error: {
          code: "invalid_request",
          message: "Request could not be processed.",
        },
      },
      400,
    );
  }

  if (error instanceof RoomServiceError) {
    if (error.code === "NOT_AUTHORIZED") {
      return jsonResponse(
        {
          error: {
            code: "not_authorized",
            message: "Room authorization failed.",
          },
        },
        401,
      );
    }
    if (error.code === "ROOM_UNAVAILABLE") {
      return jsonResponse(
        {
          error: {
            code: "room_unavailable",
            message: "Room is not available.",
          },
        },
        404,
      );
    }
  }

  if (error instanceof ServerConfigError || error instanceof RoomServiceError) {
    return jsonResponse(
      {
        error: {
          code: "service_unavailable",
          message: "Room service is unavailable.",
        },
      },
      503,
    );
  }

  return jsonResponse(
    {
      error: {
        code: "service_unavailable",
        message: "Room service is unavailable.",
      },
    },
    500,
  );
}
