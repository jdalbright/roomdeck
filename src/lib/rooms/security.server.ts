import "server-only";

import {
  createHash,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from "node:crypto";

import { ROOM_CODE_LENGTH } from "../room-code";

const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CAPABILITY_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const PARTICIPANT_ID_PATTERN = /^[A-Za-z0-9_-]{22}$/;

export function generateCapability(): string {
  return randomBytes(32).toString("base64url");
}

export function isCapabilityFormat(value: string): boolean {
  return CAPABILITY_PATTERN.test(value);
}

export function hashCapability(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("base64url");
}

export function verifyCapability(value: string, expectedHash: string): boolean {
  const actual = Buffer.from(hashCapability(value), "utf8");
  const expected = Buffer.from(expectedHash, "utf8");

  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function generateParticipantId(): string {
  const id = randomBytes(16).toString("base64url");

  if (!PARTICIPANT_ID_PATTERN.test(id)) {
    throw new Error("Could not create a participant identifier.");
  }

  return id;
}

export function generateSecureRoomCode(): string {
  let code = "";

  for (let index = 0; index < ROOM_CODE_LENGTH; index += 1) {
    code += ROOM_CODE_ALPHABET[randomInt(ROOM_CODE_ALPHABET.length)];
  }

  return code;
}
