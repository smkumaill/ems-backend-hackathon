# Authentication Setup

This backend now ships with a first-class authentication module that supports two operating modes:

- **Local** (default) – passwords are hashed with `bcrypt`, access tokens are signed with JWT, and refresh tokens are persisted in the database via a `Session` model.
- **Better Auth** – delegates credential validation to the Better Auth service while still minting local JWTs and syncing users into Prisma for the rest of the application.

## Environment Variables

Add the following variables to your environment (e.g. `.env`). Defaults are shown where applicable.

| Variable | Description |
| --- | --- |
| `AUTH_PROVIDER` | Set to `local` (default) or `better-auth` to toggle modes. |
| `JWT_ACCESS_SECRET` | Secret used to sign access tokens (`change-me` fallback). |
| `JWT_ACCESS_EXPIRES_IN` | Access token lifetime (e.g. `15m`). |
| `JWT_REFRESH_SECRET` | Secret for refresh tokens (falls back to `JWT_ACCESS_SECRET`). |
| `JWT_REFRESH_EXPIRES_IN` | Refresh token lifetime (e.g. `7d`). |
| `BETTER_AUTH_API_KEY` | (Better Auth) API key for authenticating outbound requests. |
| `BETTER_AUTH_REGISTER_URL` | (Better Auth) HTTPS endpoint for user registration. |
| `BETTER_AUTH_LOGIN_URL` | (Better Auth) HTTPS endpoint for credential verification. |
| `BETTER_AUTH_VERIFY_URL` | (Better Auth) HTTPS endpoint for access-token verification. |
| `BETTER_AUTH_REFRESH_URL` | (Better Auth) HTTPS endpoint for refreshing provider tokens. |
| `BETTER_AUTH_LOGOUT_URL` | (Better Auth) HTTPS endpoint for revoking provider sessions. |
| `BETTER_AUTH_TIMEOUT_MS` | Optional request timeout in milliseconds (defaults to `10000`). |

## Database Changes

The Prisma schema now includes:

- `AuthProvider`, `UserRole`, and `UserStatus` enums.
- Additional user columns (e.g. `passwordHash`, `authProvider`, `roles`, `lastLogin`, etc.).
- A `Session` model that tracks refresh tokens with automatic rotation and revocation.

After pulling these changes run:

```bash
npx prisma migrate dev --name auth-system
```

## HTTP Endpoints

- `POST /auth/register` – Register and receive tokens.
- `POST /auth/login` – Authenticate and receive tokens.
- `POST /auth/refresh` – Rotate tokens using a refresh token.
- `POST /auth/logout` – Revoke the provided refresh token.
- `GET /auth/me` – Return the authenticated user (requires `Authorization: Bearer <token>`).
- `GET /auth/sessions` – List active sessions for the logged-in user.
- `DELETE /auth/sessions/:id` – Revoke a specific session.

Admin-facing user management endpoints are available under `/users` and protected by JWT + role checks (`ADMIN` or `OWNER`).

## Next Steps

1. Run `npm install` to pick up the new dependencies.
2. Apply the Prisma migration to propagate schema changes.
3. Configure Better Auth URLs/keys if you intend to run in third-party mode.
4. Update the frontend to consume the new auth endpoints and attach `Authorization` headers to protected requests.

