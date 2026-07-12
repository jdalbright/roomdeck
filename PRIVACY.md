# Privacy

RoomDeck is currently a local application foundation. The landing-page room controls remain intentionally unavailable. Phase 3B adds a local participant-bound LiveKit token contract; it does not connect to a LiveKit server, enable audio/video, provision an external service, or deploy the application.

## Ephemeral local room data

The explicitly opted-in development/test memory repository may temporarily hold:

- a normalized six-character room code;
- participant-provided display names;
- opaque participant identifiers and roles;
- room creation, join, and expiration timestamps; and
- cryptographic hashes of host and participant authorization capabilities.

Plaintext host credentials and participant session tokens are returned to the appropriate caller and are not stored in room records. A valid participant session resolves only to its own minimal participant record plus public room state. Neither representation exposes credentials, session tokens, or hashes.

Rooms expire at the configured TTL. Expired rooms are removed on repository access, scheduled local cleanup, or explicit teardown. Host-authorized closure immediately removes the room, participant, and session records from process memory. Restarting the local process also removes all in-memory state.

## Phase 3B token contents

An authenticated call to `POST /api/rooms/:code/livekit-token` creates a signed JWT locally. The token contains:

- the caller's opaque participant identifier as its identity;
- the caller's display name;
- a neutral namespaced room name derived from the configured application namespace and public room code;
- join, media publish, media subscribe, and data publish permissions; and
- issuance/not-before and expiration timing for a five-minute lifetime.

The token does not grant room creation, administration, listing, or recording. The response contains only the configured public WebSocket URL, signed token, and numeric TTL. It never contains the LiveKit API key or secret. The issuer does not log the token, key, or secret.

JWT signing is local cryptographic work. Phase 3B does not send the JWT, room state, display name, or participant identifier to LiveKit or another external service. If a later client integration uses this token to connect to a configured LiveKit service, that will transmit participant and media-related data to that service and requires a separate privacy review and documentation update. RoomDeck does not claim end-to-end encryption.

## Security boundaries

Room codes are locators, not passwords. Reading room state and requesting a LiveKit participant token require a participant session capability. Closing a room requires the separate host credential. A valid session is accepted only in its own room and resolves only its bound participant. Inputs are format-validated, and API errors omit credentials, provider details, hostnames, stack traces, and internal exception data.

Keep returned room capabilities and LiveKit JWTs out of URLs, logs, screenshots, analytics, and shared messages. Do not place sensitive information in room codes, display names, prompts, or test fixtures.

## Configuration

In-memory storage requires an explicit development/test opt-in and is rejected in production. Missing or incomplete LiveKit settings fail closed with a sanitized service-unavailable response. API keys and secrets are server-only configuration; only the non-secret server URL is returned to an authenticated participant.

Environment files can contain credentials and are ignored by default. The checked-in example leaves service credentials empty. Never commit real credentials, and rotate any value that may have been exposed.

The source repository may be public, but the application is not deployed. This document must be updated before enabling room controls, connecting an external service, adding shared storage, processing media, or launching a hosted service.
