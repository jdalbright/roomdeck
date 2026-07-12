# RoomDeck

**Real-time rooms and party games.**

RoomDeck is a clean foundation for browser-based rooms where friends can talk, play, and share a screen. Phase 3B adds a tested, local-only participant-bound LiveKit token contract. It does not connect to LiveKit, enable media or landing-page controls, provision services, or deploy the application.

## Phase 3B local contract scope

Implemented locally:

- all accepted Phase 3A room behavior: validated configuration, explicit development/test memory storage, TTL-bound room/session records, separate host and participant capabilities, and create/join/read/close routes;
- authorization internals that resolve a valid room session to only that session's own opaque participant identity, display name, role, and public room state;
- a server-only LiveKit issuer using `livekit-server-sdk` with an explicit five-minute TTL;
- participant tokens scoped to the neutral `roomdeck:<namespace>:room:<code>` room name, with only join, publish, subscribe, and data-publish permissions;
- no room-create, room-admin, room-list, or room-record grants;
- `POST /api/rooms/:code/livekit-token`, authenticated by the existing participant Bearer session capability; and
- focused tests for participant/session binding, minimized JWT grants, route wiring, configuration failures, sanitized errors, and secret/token logging boundaries.

Not implemented in this phase:

- a LiveKit server connection, cloud project, self-hosted service, webhook, moderation, media UI, or real credentials;
- Redis or any other shared-state adapter;
- enabled landing-page create/join controls; or
- room chat, games, deployment, or account provisioning.

## Local development

Requirements:

- Node.js 20.9 or newer
- npm

```bash
npm install
cp .env.example .env.local
npm run dev
```

The example leaves service credentials empty. To exercise the token contract locally, supply explicitly synthetic values and a reserved `.test` WebSocket URL in `.env.local`. Signing a JWT is local cryptographic work and does not contact that URL or any external service. Real credentials belong only in a separately reviewed integration phase. The API key and secret are read only by server-only modules and are never included in responses.

## Local room API

The landing-page controls remain disabled. The local contracts can be exercised directly:

- `POST /api/rooms` with JSON `{ "displayName": "Host" }`
- `POST /api/rooms/join` with JSON `{ "code": "ABC234", "displayName": "Guest" }`
- `GET /api/rooms/:code` with `Authorization: Bearer SESSION_TOKEN`
- `POST /api/rooms/:code/livekit-token` with the same Bearer participant session token
- `DELETE /api/rooms/:code` with `x-room-host-credential: <host credential>`

The token endpoint returns exactly:

```json
{
  "url": "wss://livekit.example.test",
  "token": "<signed five-minute participant JWT>",
  "ttlSeconds": 300
}
```

A missing or incomplete LiveKit configuration fails with a sanitized `503`. Invalid participant sessions fail with the existing sanitized `401`, and unavailable rooms fail with the existing sanitized `404`. Credentials are returned only to the appropriate create/join caller. Public room and authorization state never contains capability plaintext or hashes.

## Quality checks

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

## Project status

This repository contains public source for a local working foundation. It has no deployment, production storage adapter, provisioned real-time service, or real service credentials. Production configuration fails closed when shared-state or LiveKit server settings are missing. Phase 3B is a tested injectable boundary, not a live integration.

## License

MIT. See [LICENSE](LICENSE).
