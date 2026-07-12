import "server-only";

import type {
  PublicRoomState,
  RoomParticipant,
  RoomRole,
} from "./contracts";
import {
  hashCapability,
  verifyCapability,
} from "./security.server";

interface StoredParticipant {
  id: string;
  displayName: string;
  role: RoomRole;
  joinedAtMs: number;
}

interface StoredRoom {
  code: string;
  createdAtMs: number;
  expiresAtMs: number;
  hostCredentialHash: string;
  participants: Map<string, StoredParticipant>;
  sessionsByHash: Map<string, string>;
}

export interface NewRoomRecord {
  code: string;
  createdAtMs: number;
  expiresAtMs: number;
  hostCredentialHash: string;
  host: StoredParticipant;
  hostSessionHash: string;
}

export interface NewParticipantRecord extends StoredParticipant {
  sessionHash: string;
}

export type AuthorizedRoomResult =
  | {
      kind: "ok";
      room: PublicRoomState;
      participant: RoomParticipant;
    }
  | { kind: "not_authorized" }
  | { kind: "unavailable" };

export type JoinRoomResult =
  | { kind: "ok"; room: PublicRoomState; participant: RoomParticipant }
  | { kind: "full" }
  | { kind: "unavailable" };

export type CloseRoomResult =
  | { kind: "closed" }
  | { kind: "not_authorized" }
  | { kind: "unavailable" };

export interface RoomRepository {
  create(record: NewRoomRecord): boolean | Promise<boolean>;
  join(
    code: string,
    participant: NewParticipantRecord,
    maximumParticipants: number,
  ): JoinRoomResult | Promise<JoinRoomResult>;
  readAuthorized(
    code: string,
    sessionToken: string,
  ): AuthorizedRoomResult | Promise<AuthorizedRoomResult>;
  closeAuthorized(
    code: string,
    hostCredential: string,
  ): CloseRoomResult | Promise<CloseRoomResult>;
  teardownExpired(): number | Promise<number>;
}

export interface InMemoryRoomRepositoryOptions {
  namespace: string;
  now?: () => number;
}

function toParticipant(participant: StoredParticipant): RoomParticipant {
  return {
    id: participant.id,
    displayName: participant.displayName,
    role: participant.role,
    joinedAt: new Date(participant.joinedAtMs).toISOString(),
  };
}

function toPublicRoom(room: StoredRoom): PublicRoomState {
  const participants = Array.from(room.participants.values(), toParticipant);

  return {
    code: room.code,
    status: "open",
    createdAt: new Date(room.createdAtMs).toISOString(),
    expiresAt: new Date(room.expiresAtMs).toISOString(),
    participantCount: participants.length,
    participants,
  };
}

/**
 * Deterministic, single-process storage for explicitly opted-in development and
 * tests. It is not a production shared-state implementation.
 */
export class InMemoryRoomRepository implements RoomRepository {
  readonly #namespace: string;
  readonly #now: () => number;
  readonly #rooms = new Map<string, StoredRoom>();

  constructor(options: InMemoryRoomRepositoryOptions) {
    this.#namespace = options.namespace;
    this.#now = options.now ?? Date.now;
  }

  get size(): number {
    this.teardownExpired();
    return this.#rooms.size;
  }

  create(record: NewRoomRecord): boolean {
    this.#deleteIfExpired(record.code);
    const key = this.#key(record.code);
    if (this.#rooms.has(key)) return false;

    this.#rooms.set(key, {
      code: record.code,
      createdAtMs: record.createdAtMs,
      expiresAtMs: record.expiresAtMs,
      hostCredentialHash: record.hostCredentialHash,
      participants: new Map([[record.host.id, { ...record.host }]]),
      sessionsByHash: new Map([[record.hostSessionHash, record.host.id]]),
    });
    return true;
  }

  join(
    code: string,
    participant: NewParticipantRecord,
    maximumParticipants: number,
  ): JoinRoomResult {
    const room = this.#activeRoom(code);
    if (!room) return { kind: "unavailable" };
    if (room.participants.size >= maximumParticipants) return { kind: "full" };

    const { sessionHash, ...storedParticipant } = participant;
    room.participants.set(participant.id, storedParticipant);
    room.sessionsByHash.set(sessionHash, participant.id);

    return {
      kind: "ok",
      room: toPublicRoom(room),
      participant: toParticipant(storedParticipant),
    };
  }

  readAuthorized(code: string, sessionToken: string): AuthorizedRoomResult {
    const room = this.#activeRoom(code);
    if (!room) return { kind: "unavailable" };

    const participantId = room.sessionsByHash.get(hashCapability(sessionToken));
    if (!participantId) {
      return { kind: "not_authorized" };
    }
    const participant = room.participants.get(participantId);
    if (!participant) {
      return { kind: "not_authorized" };
    }

    return {
      kind: "ok",
      room: toPublicRoom(room),
      participant: toParticipant(participant),
    };
  }

  closeAuthorized(code: string, hostCredential: string): CloseRoomResult {
    const room = this.#activeRoom(code);
    if (!room) return { kind: "unavailable" };
    if (!verifyCapability(hostCredential, room.hostCredentialHash)) {
      return { kind: "not_authorized" };
    }

    this.#rooms.delete(this.#key(code));
    return { kind: "closed" };
  }

  teardownExpired(): number {
    const now = this.#now();
    let removed = 0;

    for (const [key, room] of this.#rooms) {
      if (room.expiresAtMs <= now) {
        this.#rooms.delete(key);
        removed += 1;
      }
    }

    return removed;
  }

  clear(): void {
    this.#rooms.clear();
  }

  #key(code: string): string {
    return `${this.#namespace}:room:${code}`;
  }

  #activeRoom(code: string): StoredRoom | null {
    this.#deleteIfExpired(code);
    return this.#rooms.get(this.#key(code)) ?? null;
  }

  #deleteIfExpired(code: string): void {
    const key = this.#key(code);
    const room = this.#rooms.get(key);
    if (room && room.expiresAtMs <= this.#now()) {
      this.#rooms.delete(key);
    }
  }
}
