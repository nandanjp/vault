# ADR-0009 — One owner signs in; everyone else reads public photos

**Status:** Accepted · 2026-12-01

## Context

The previous vault had an auth service with registration, JWTs, refresh tokens in
Redis and gRPC token validation. There is one user.

`endgame` puts authentication at the edge and has no login code. That does not work
here: the same hostname serves a landing page to anonymous visitors and a private
library to the owner, so the application has to tell them apart.

## Decision

- **One owner, no user table.** A password hash (scrypt, from `node:crypto`) and a
  session-signing key are supplied in a Kubernetes secret. There is no registration.
- **Sessions are a signed, expiring, `HttpOnly`, `SameSite=Lax` cookie.** Nothing is
  stored server-side.
- **Every route is owner-only unless it is explicitly public.** Public routes are the
  landing page, `/api/public/*`, and `thumb` and `display` media for photos whose
  `public` flag is set.
- **Public is a boolean on the photo**, set by the owner from the app. Collections
  have no public state in v1.

## Consequences

- Login is rate-limited in the application; there is no edge in front of it doing
  that. Five failures per client address lock that address out for fifteen minutes,
  including for the right password. The counter is in memory, so a restart forgives
  everyone, and the address is Cloudflare's `CF-Connecting-IP`, trusted because the
  tunnel is the only way in.
- The guard is default-deny over `/api`, with public paths listed by pattern. A
  visitor asking for a path that does not exist gets 401, not 404.
- A stateless cookie cannot be revoked individually. Signing out everywhere means
  rotating the key and restarting the pod.
- Changing the password is `kubectl patch secret` and a rollout restart, not a
  screen in the app.
- Private media is sent `Cache-Control: private`, so Cloudflare does not cache it.
  Public media is cacheable, which means **un-publishing a photo does not recall
  copies already in Cloudflare's or a visitor's cache**. Public media gets a short
  shared max-age to bound that, at the cost of more origin hits.
- Media ids are random and unguessable, but that is not the access control; the flag
  check on every media request is.
- The step-1 rule that the service boots with no configuration ends at step 4: with
  no password hash set, the service boots with login disabled, not with a default.
- What the public side looks like beyond one page of flagged photos is undecided and
  deliberately not designed here.
