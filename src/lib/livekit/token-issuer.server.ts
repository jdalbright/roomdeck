import "server-only";

import { AccessToken } from "livekit-server-sdk";

import type { AuthorizedParticipantSession } from "@/lib/rooms/contracts";
import type { LiveKitServerConfig } from "@/lib/rooms/config.server";

export const LIVEKIT_TOKEN_TTL_SECONDS = 5 * 60;

export interface IssuedLiveKitToken {
  url: string;
  token: string;
  ttlSeconds: number;
}

export interface LiveKitTokenIssuerOptions {
  namespace: string;
  liveKit: LiveKitServerConfig;
}

/** Server-only boundary for least-privilege participant join tokens. */
export class LiveKitTokenIssuer {
  readonly #namespace: string;
  readonly #liveKit: LiveKitServerConfig;

  constructor(options: LiveKitTokenIssuerOptions) {
    this.#namespace = options.namespace;
    this.#liveKit = options.liveKit;
  }

  async issue(
    authorization: AuthorizedParticipantSession,
  ): Promise<IssuedLiveKitToken> {
    const roomName = [
      "roomdeck",
      this.#namespace,
      "room",
      authorization.room.code,
    ].join(":");
    const accessToken = new AccessToken(
      this.#liveKit.apiKey,
      this.#liveKit.apiSecret,
      {
        identity: authorization.participant.id,
        name: authorization.participant.displayName,
        ttl: LIVEKIT_TOKEN_TTL_SECONDS,
      },
    );

    accessToken.addGrant({
      roomJoin: true,
      room: roomName,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
    });

    return {
      url: this.#liveKit.url,
      token: await accessToken.toJwt(),
      ttlSeconds: LIVEKIT_TOKEN_TTL_SECONDS,
    };
  }
}
