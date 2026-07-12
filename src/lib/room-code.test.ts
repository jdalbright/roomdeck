import { describe, expect, it } from "vitest";

import {
  isValidRoomCode,
  normalizeRoomCode,
  ROOM_CODE_LENGTH,
} from "./room-code";

describe("normalizeRoomCode", () => {
  it("trims, uppercases, and removes visual separators", () => {
    expect(normalizeRoomCode("  ab-c 2d  ")).toBe("ABC2D");
  });

  it("leaves unsupported punctuation visible for validation", () => {
    expect(normalizeRoomCode("AB!C2D")).toBe("AB!C2D");
  });
});

describe("isValidRoomCode", () => {
  it("accepts a normalized code in the unambiguous alphabet", () => {
    expect(isValidRoomCode("hk-7m 2q")).toBe(true);
  });

  it.each(["ABC12", "ABC1234", "ABC10D", "AB!C2D", ""]) (
    "rejects %j",
    (candidate) => {
      expect(isValidRoomCode(candidate)).toBe(false);
    },
  );

  it("keeps the public code length stable", () => {
    expect(ROOM_CODE_LENGTH).toBe(6);
  });
});
