import "server-only";

import { isValidRoomCode, normalizeRoomCode } from "../room-code";
import type {
  AuthorizedParticipantSession,
  CreatedRoomSession,
  CreateRoomInput,
  JoinedRoomSession,
  JoinRoomInput,
  PublicRoomState,
  RoomParticipant,
} from "./contracts";
import {
  MAX_DISPLAY_NAME_LENGTH,
  MAX_ROOM_PARTICIPANTS,
} from "./contracts";
import type { RoomRepository } from "./repository.server";
import {
  generateCapability,
  generateParticipantId,
  generateSecureRoomCode,
  hashCapability,
  isCapabilityFormat,
} from "./security.server";

export type RoomServiceErrorCode =
  | "INVALID_INPUT"
  | "ROOM_UNAVAILABLE"
  | "NOT_AUTHORIZED"
  | "SERVICE_UNAVAILABLE";

export class RoomServiceError extends Error {
  readonly code: RoomServiceErrorCode;

  constructor(code: RoomServiceErrorCode) {
    super(code);
    this.name = "RoomServiceError";
    this.code = code;
  }
}

export interface RoomServiceOptions {
  ttlSeconds: number;
  now?: () => number;
  generateCode?: () => string;
  generateCapability?: () => string;
  generateParticipantId?: () => string;
}

const MAX_RAW_ROOM_CODE_LENGTH = 24;
const ROOM_CODE_CREATION_ATTEMPTS = 8;
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/u;

function validateDisplayName(input: unknown): string {
  if (typeof input !== "string") {
    throw new RoomServiceError("INVALID_INPUT");
  }

  const value = input.trim().replace(/\s+/gu, " ");
  if (
    value.length < 1 ||
    value.length > MAX_DISPLAY_NAME_LENGTH ||
    CONTROL_CHARACTERS.test(value)
  ) {
    throw new RoomServiceError("INVALID_INPUT");
  }
  return value;
}

function validateRoomCode(input: unknown): string {
  if (
    typeof input !== "string" ||
    input.length < 1 ||
    input.length > MAX_RAW_ROOM_CODE_LENGTH
  ) {
    throw new RoomServiceError("INVALID_INPUT");
  }

  const code = normalizeRoomCode(input);
  if (!isValidRoomCode(code)) {
    throw new RoomServiceError("INVALID_INPUT");
  }
  return code;
}

function validateAuthorizationCapability(input: unknown): string {
  if (typeof input !== "string" || !isCapabilityFormat(input)) {
    throw new RoomServiceError("NOT_AUTHORIZED");
  }
  return input;
}

export class RoomService {
  readonly #repository: RoomRepository;
  readonly #ttlMilliseconds: number;
  readonly #now: () => number;
  readonly #generateCode: () => string;
  readonly #generateCapability: () => string;
  readonly #generateParticipantId: () => string;

  constructor(repository: RoomRepository, options: RoomServiceOptions) {
    this.#repository = repository;
    this.#ttlMilliseconds = options.ttlSeconds * 1_000;
    this.#now = options.now ?? Date.now;
    this.#generateCode = options.generateCode ?? generateSecureRoomCode;
    this.#generateCapability =
      options.generateCapability ?? generateCapability;
    this.#generateParticipantId =
      options.generateParticipantId ?? generateParticipantId;
  }

  async createRoom(input: CreateRoomInput): Promise<CreatedRoomSession> {
    const displayName = validateDisplayName(input?.displayName);
    const createdAtMs = this.#now();
    const hostCredential = this.#generateCapability();
    const sessionToken = this.#generateCapability();
    const participant: RoomParticipant = {
      id: this.#generateParticipantId(),
      displayName,
      role: "host",
      joinedAt: new Date(createdAtMs).toISOString(),
    };

    for (let attempt = 0; attempt < ROOM_CODE_CREATION_ATTEMPTS; attempt += 1) {
      const code = validateRoomCode(this.#generateCode());
      const created = await this.#repository.create({
        code,
        createdAtMs,
        expiresAtMs: createdAtMs + this.#ttlMilliseconds,
        hostCredentialHash: hashCapability(hostCredential),
        host: {
          ...participant,
          joinedAtMs: createdAtMs,
        },
        hostSessionHash: hashCapability(sessionToken),
      });

      if (created) {
        const room = await this.readRoom(code, sessionToken);
        return {
          room,
          participant,
          hostCredential,
          sessionToken,
        };
      }
    }

    throw new RoomServiceError("SERVICE_UNAVAILABLE");
  }

  async joinRoom(input: JoinRoomInput): Promise<JoinedRoomSession> {
    const code = validateRoomCode(input?.code);
    const displayName = validateDisplayName(input?.displayName);
    const joinedAtMs = this.#now();
    const sessionToken = this.#generateCapability();
    const result = await this.#repository.join(
      code,
      {
        id: this.#generateParticipantId(),
        displayName,
        role: "participant",
        joinedAtMs,
        sessionHash: hashCapability(sessionToken),
      },
      MAX_ROOM_PARTICIPANTS,
    );

    if (result.kind !== "ok") {
      throw new RoomServiceError("ROOM_UNAVAILABLE");
    }

    return {
      room: result.room,
      participant: result.participant,
      sessionToken,
    };
  }

  async readRoom(codeInput: string, sessionTokenInput: string): Promise<PublicRoomState> {
    const authorization = await this.authorizeParticipantSession(
      codeInput,
      sessionTokenInput,
    );
    return authorization.room;
  }

  async authorizeParticipantSession(
    codeInput: string,
    sessionTokenInput: string,
  ): Promise<AuthorizedParticipantSession> {
    const code = validateRoomCode(codeInput);
    const sessionToken = validateAuthorizationCapability(sessionTokenInput);
    const result = await this.#repository.readAuthorized(code, sessionToken);

    if (result.kind === "unavailable") {
      throw new RoomServiceError("ROOM_UNAVAILABLE");
    }
    if (result.kind === "not_authorized") {
      throw new RoomServiceError("NOT_AUTHORIZED");
    }
    return { room: result.room, participant: result.participant };
  }

  async closeRoom(codeInput: string, hostCredentialInput: string): Promise<void> {
    const code = validateRoomCode(codeInput);
    const hostCredential = validateAuthorizationCapability(hostCredentialInput);
    const result = await this.#repository.closeAuthorized(code, hostCredential);

    if (result.kind === "unavailable") {
      throw new RoomServiceError("ROOM_UNAVAILABLE");
    }
    if (result.kind === "not_authorized") {
      throw new RoomServiceError("NOT_AUTHORIZED");
    }
  }
}
