export const ROOM_CODE_LENGTH = 6;

const ROOM_CODE_PATTERN = /^[A-HJ-NP-Z2-9]{6}$/;
const VISUAL_SEPARATORS = /[\s-]+/g;

/**
 * Produces the canonical form used for room-code comparisons.
 *
 * Only whitespace and hyphens are removed. Other punctuation remains so an
 * invalid input cannot silently become a valid room code.
 */
export function normalizeRoomCode(input: string): string {
  return input.trim().toUpperCase().replace(VISUAL_SEPARATORS, "");
}

/**
 * Checks a candidate against the six-character, unambiguous room alphabet.
 * The letters I and O and the digits 0 and 1 are intentionally excluded.
 */
export function isValidRoomCode(input: string): boolean {
  const normalized = normalizeRoomCode(input);

  return (
    normalized.length === ROOM_CODE_LENGTH &&
    ROOM_CODE_PATTERN.test(normalized)
  );
}
