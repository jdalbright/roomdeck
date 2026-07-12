# Security Policy

RoomDeck is in an early local-development stage and has no production service.

## Reporting a vulnerability

Share suspected vulnerabilities privately with the project maintainer. Do not include credentials, access tokens, personal data, or exploit details in a public issue.

A useful report includes:

- the affected file or feature;
- steps to reproduce with non-sensitive test data;
- the expected and observed behavior; and
- a suggested mitigation, if known.

## Baseline security practices

- Never commit `.env` files, tokens, or private keys.
- Keep LiveKit and Redis credentials server-side unless a value is explicitly intended for the browser.
- Treat room codes as identifiers, not authentication secrets.
- Add authorization, rate limiting, and abuse controls before enabling room creation or joining.
- Review dependencies and run the full quality suite before release.

There are no supported releases yet.
