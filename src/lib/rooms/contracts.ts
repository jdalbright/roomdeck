export const MAX_DISPLAY_NAME_LENGTH = 40;
export const MAX_ROOM_PARTICIPANTS = 16;

export type RoomRole = "host" | "participant";
export type RoomStatus = "open";

export interface RoomParticipant {
  id: string;
  displayName: string;
  role: RoomRole;
  joinedAt: string;
}

/** Safe room data that may cross the server-to-client boundary. */
export interface PublicRoomState {
  code: string;
  status: RoomStatus;
  createdAt: string;
  expiresAt: string;
  participantCount: number;
  participants: RoomParticipant[];
}

export interface AuthorizedParticipantSession {
  room: PublicRoomState;
  participant: RoomParticipant;
}

export interface CreateRoomInput {
  displayName: string;
}

export interface JoinRoomInput {
  code: string;
  displayName: string;
}

export interface CreatedRoomSession {
  room: PublicRoomState;
  participant: RoomParticipant;
  hostCredential: string;
  sessionToken: string;
}

export interface JoinedRoomSession {
  room: PublicRoomState;
  participant: RoomParticipant;
  sessionToken: string;
}
