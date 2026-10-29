# Authentication reference

This document describes the authentication system as it currently exists in this project. Read it from top to bottom when tracing a request. The code is intentionally split into layers, but the complete flow is shown here in one place.

## The five layers

```text
HTTP request
    |
    v
Middleware: cookies, rate limits, access-token verification
    |
    v
Route/controller: choose the use case and translate HTTP input/output
    |
    v
Service: authentication rules and orchestration
    |
    v
Repository: database queries
    |
    v
PostgreSQL
```

The separation is useful because each layer answers a different question:

| Layer | Question | Current location |
|---|---|---|
| Route | Which middleware and controller run? | `src/routes/pendingUsers.routes.ts` |
| Controller | What HTTP data comes in and out? | `src/controller/pendingUser.controller.ts` |
| Password helper | How is a password verified? | `src/utils/password.ts` |
| Session service | How are refresh sessions created and rotated? | `src/service/session.service.ts` |
| Auth service | What should happen during registration/login? | `src/service/pendingUsers.service.ts` |
| Repository | Which SQL operation is performed? | `src/repository/pendingUsers.ts`, `src/repository/refreshSessions.ts` |
| Schema/migration | What tables and columns exist? | `src/db`, `drizzle` |
| Rate limiting | How many attempts are allowed? | `src/middleware/rateLimit.ts` |

## Data stored by the system

### `users`

The permanent account. It contains the Argon2id password hash, not the original password.

### `pending_users`

An account waiting for email verification. The password is already hashed before it is placed here. The OTP and expiration time are stored with it.

### `refresh_sessions`

A server-side list of refresh sessions. It stores:

- the user ID;
- a hash of the refresh token;
- the token family;
- expiration time;
- revocation time;
- the ID of the replacement session.

The raw refresh token is not stored in PostgreSQL.

## Registration flow

Endpoint: `POST /api/pending_user`

```text
1. Global API limiter runs.
2. Registration IP and identity limiters run.
3. PendingUserController.createUser reads name, email, password.
4. BlogService.registerUser runs.
5. hashPassword creates an Argon2id hash.
6. A six-digit OTP and ten-minute expiration are generated.
7. PendingUsersRepository.insert writes the pending user.
8. The controller returns a response.
```

The current code generates and stores the OTP. An email provider has not yet been connected, so sending the OTP is still a future feature.

## Email verification flow

Endpoint: `POST /api/pending_user/register`

```text
1. Global API and OTP limiters run.
2. CreateUserController.verifyCode reads email and code.
3. VerifyService.verifyUserOtp finds the matching pending row.
4. The expiration time is checked.
5. UsersRepository.insert copies the already-hashed password into users.
6. An access JWT is created.
7. SessionService.createRefreshSession creates a random refresh token.
8. The hash of that refresh token is stored in refresh_sessions.
9. setAuthCookies writes both values as cookies.
10. The pending row is deleted.
```

`setAuthCookies` does not create tokens. Services create the values; the controller only places them in HTTP cookies.

## Login flow

Endpoint: `POST /api/pending_user/login`

```text
1. Global API and login limiters run.
2. LogInController reads email and password.
3. LogInService finds the user by email.
4. verifyPassword checks the supplied password against the stored hash.
5. A valid legacy bcrypt hash is upgraded to Argon2id.
6. A one-hour access JWT is created.
7. A seven-day refresh session is created in the database.
8. setAuthCookies writes both cookies.
9. The response contains user information, but not the token values.
```

## Password verification

`src/utils/password.ts` supports two formats only for migration:

```text
Hash begins with $argon2id$
    -> argon2.verify(password, storedHash)

Hash begins with $2a$, $2b$, or $2y$
    -> bcrypt.compare(password, storedHash)
    -> if valid, replace it with a new Argon2id hash
```

This is not needed for a brand-new project with an empty database. A new Argon2-only project can remove bcrypt support entirely:

1. Keep only `argon2`.
2. Make `verifyPassword` call `argon2.verify` directly.
3. Remove `needsRehash`.
4. Remove bcrypt dependencies after all legacy hashes have migrated.

The compatibility code exists because this project may already contain bcrypt hashes.

## Authenticated requests

Example: `GET /api/pending_user/profile`

```text
1. Global API limiter runs.
2. verifyToken reads the token cookie.
3. jsonwebtoken verifies the access JWT signature and expiration.
4. The decoded user ID is placed in req.user.
5. ProfileController reads req.user.id.
6. The service calls the repository to load the profile.
7. The controller returns the response.
```

The access-token check is currently stateless. It does not query `refresh_sessions`. The database session is checked only when a refresh token is used.

## Cookies

After login, both cookies normally exist immediately:

| Cookie | Purpose | Lifetime | Path |
|---|---|---:|---|
| `token` | Access JWT | 1 hour | `/` |
| `refreshToken` | Opaque refresh token | 7 days | `/api/pending_user` |

`httpOnly` means browser JavaScript cannot read them through `document.cookie`. DevTools can still display them.

The cookie path is a sending rule, not an instruction to call an endpoint. The browser sends `refreshToken` to `/api/pending_user/refresh` because that URL matches the cookie path.

The backend does not automatically call the refresh endpoint. The frontend must call it when a protected request receives `401`, then retry the original request once.

## Refresh flow

Endpoint: `POST /api/pending_user/refresh`

```text
1. Frontend calls the endpoint with credentials included.
2. Browser automatically sends the refreshToken cookie.
3. RefreshController reads req.cookies.refreshToken.
4. SessionService hashes the raw token.
5. The hash is looked up in refresh_sessions.
6. The row must exist, be unexpired, and not be revoked.
7. The old row is revoked.
8. A new refresh token is generated and its hash is stored.
9. A new one-hour access JWT is generated.
10. The response replaces both cookies.
```

The raw token is hashed before the database lookup because a database leak should not directly reveal a usable bearer token. Refresh tokens are random high-entropy values, so SHA-256 is sufficient for this lookup; passwords need slow memory-hard hashing because human passwords are guessable.

If a previously revoked refresh token is presented again, the whole token family is revoked. This detects a copied refresh token.

## Logout flow

Endpoint: `POST /api/pending_user/logout`

```text
1. Browser automatically sends the current refreshToken cookie.
2. LogInController passes it to LogInService.
3. SessionService hashes it and sets revokedAt in refresh_sessions.
4. The access cookie is expired in the browser.
5. The refresh cookie is cleared in the browser.
```

Cookie deletion alone only affects the current browser. Database revocation is what invalidates a copied refresh token.

A separate login on another device creates a separate session, so logging out one device does not automatically log out every device.

## Rate limits

`src/middleware/rateLimit.ts` applies several independent protections:

```text
IP limit
    limits total traffic from one client address

Email identity limit
    limits attempts against one normalized email across IPs

IP + email limit
    limits repeated attempts against one account from one address
```

The registration, OTP, and login flows have separate identity limiters so one flow does not consume another flow's quota. The current store is in memory; a multi-instance production deployment needs a shared store such as Redis.

## Debugging checklist

When login succeeds but refresh fails, check these in order:

1. Did login happen after the `refresh_sessions` migration was applied?
2. Did the login response contain two `Set-Cookie` headers?
3. Is the refresh cookie marked `HttpOnly` and stored by the browser?
4. Is the request exactly `POST /api/pending_user/refresh`?
5. Is the frontend sending credentials?
6. Does the refresh request contain a `Cookie` header?
7. Does the database contain an active `refresh_sessions` row for that user?
8. Did the frontend retry the original request after refresh succeeded?

Do not paste cookie values into logs or chat. They are bearer credentials.

## Current follow-up work

The next improvements are separate from the refresh-token lifecycle:

- add a frontend refresh interceptor or equivalent client flow;
- validate JWT payloads instead of casting them to `any`;
- add issuer, audience, and explicit token-purpose claims;
- add Zod request validation;
- add security headers and review CORS;
- configure a shared rate-limit store for multiple production instances;
- add OAuth through Auth.js only after this custom flow is understood.
