import { describe, expect, it } from "vitest";

import {
  generateCapability,
  generateParticipantId,
  generateSecureRoomCode,
  hashCapability,
  isCapabilityFormat,
  verifyCapability,
} from "./security.server";


describe("room security primitives", () => {
  it("generates unique fixed-length random capabilities", () => {
    const first = generateCapability();
    const second = generateCapability();

    expect(first).not.toBe(second);
    expect(isCapabilityFormat(first)).toBe(true);
    expect(first).toHaveLength(43);
  });

  it("hashes capabilities and verifies without storing plaintext", () => {
    const capability = generateCapability();
    const hash = hashCapability(capability);

    expect(hash).not.toContain(capability);
    expect(verifyCapability(capability, hash)).toBe(true);
    expect(verifyCapability(generateCapability(), hash)).toBe(false);
  });

  it("generates valid opaque participant IDs and room codes", () => {
    expect(generateParticipantId()).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(generateSecureRoomCode()).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
  });
});
