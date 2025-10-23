# @adminjs/keycloak

Lightweight AdminJS authentication addon for Keycloak (OpenID Connect).  
This addon provides a small authentication provider that exchanges an authorization code for tokens, fetches userinfo, and returns an AdminJS `CurrentAdmin` object.

---

## Contents

- Overview
- Installation
- Quick usage
- Configuration
- API reference
  - `KeycloakAuthProvider`
  - `Urls`
  - Helper functions: `getToken`, `getUserInfo`, `GrantType`
  - Types
  - Errors

---

## Overview

The addon implements an AdminJS `AuthProvider` that integrates with Keycloak's OpenID Connect endpoints:

- Redirects users to Keycloak's authorization endpoint.
- Exchanges authorization codes at the token endpoint.
- Optionally refreshes tokens using the refresh token.
- Fetches userinfo to populate the `CurrentAdmin` object returned to AdminJS.

It keeps things intentionally small and unopinionated so you can adapt it into your AdminJS setup.

---

## Installation

```adminjs-keycloak/docs/README.md#L60-84
# Example (npm)
npm install @adminjs/keycloak
```

---

## Quick usage

Below is a minimal example showing how to plug the provider into AdminJS.

```adminjs-keycloak/docs/README.md#L86-122
// app.js (example)

import AdminJS from 'adminjs'
import express from 'express'
import AdminJSExpress from '@adminjs/express'
import KeycloakAuthProvider from '@adminjs/keycloak'

// Keycloak client configuration
const keycloakConfig = {
  keycloakUrl: 'https://your-keycloak-server.com',
  realm: 'your-realm',
  clientId: 'your-client-id',
  clientSecret: 'your-client-secret',
  redirectUri: 'https://your-admin.example.com/admin/login', // must match Keycloak client settings
  scopes: ['offline_access'], // optional additional scopes
}

const authProvider = new KeycloakAuthProvider({ keycloakConfig })

const adminJs = new AdminJS({
  databases: [],
  rootPath: '/admin',
  auth: {
    provider: authProvider,
  },
})

const app = express()
const router = AdminJSExpress.buildRouter(adminJs)
app.use(adminJs.options.rootPath, router)
app.listen(3000)
```

Notes:
- AdminJS expects the auth provider to expose `getUiProps()` so the login page can include a Keycloak auth URL. The provider's `getUiProps()` returns an object containing `authProvider.authUrl`.
- The provider expects to receive the authorization `code` (in form data or query) and a `redirectUri` when `handleLogin` is called.

---

## Configuration

The provider accepts a `keycloakConfig` object:

- `keycloakUrl` (string) — base Keycloak URL (e.g. `https://auth.example.com`)
- `realm` (string) — realm name
- `clientId` (string) — Keycloak client id
- `clientSecret` (string) — Keycloak client secret
- `redirectUri` (string) — redirect URI registered in Keycloak
- `scopes?` (string[]) — optional extra scopes (by default `['openid','profile','email']` are included)

Example type:
```adminjs-keycloak/docs/README.md#L146-188
// KeycloakConfig (informational)
{
  keycloakUrl: string
  realm: string
  clientId: string
  clientSecret: string
  redirectUri: string
  scopes?: string[]
}
```

---

## API Reference

All exported code lives under the package root. Below are the main public pieces.

### KeycloakAuthProvider (class)

- Import:
  - Default export: `import KeycloakAuthProvider from '@adminjs/keycloak'`
  - Named export is also available: `import { KeycloakAuthProvider } from '@adminjs/keycloak'`

- Constructor:
  - `new KeycloakAuthProvider({ keycloakConfig })`

- Methods (overrides from AdminJS `BaseAuthProvider`):
  - `getUiProps(): Record<string, any>`
    - Returns UI properties for the AdminJS login page. Contains `authProvider.authUrl` — the Keycloak authorization URL.
  - `handleLogin(opts: LoginHandlerOptions, _context?: any): Promise<CurrentAdmin | null>`
    - Exchanges authorization `code` for tokens and returns a `CurrentAdmin`.
    - Looks for `code` in `opts.query.code` or `opts.data.code`.
  - `handleLogout(_context?: any): Promise<any>`
    - Returns a Keycloak end-session URL (client-side should redirect to this).
  - `handleRefreshToken(opts: RefreshTokenHandlerOptions, context?: any): Promise<any>`
    - Endpoint to refresh tokens; returns updated `_auth` object or `{}`.
    - Will look for `context.currentAdmin._auth.refreshToken` and exchange it for new tokens.

Notes:
- The provider performs the code -> token exchange using `getToken` and then calls `getUserInfo` to fetch email/username/name and roles.
- If the user info indicates the email is not verified, the provider throws a `KeycloakError.notVerified`.

### Urls (class)

Utility to build Keycloak URLs for a configured client/realm:

- `new Urls(keycloakConfig)`
- Methods:
  - `auth()` — returns the authorization endpoint URL with client id, response_type=code, redirect_uri and scope.
  - `token()` — returns the token endpoint URL.
  - `userInfo()` — returns the userinfo endpoint URL.
  - `logout()` — returns Keycloak logout (end-session) URL with `post_logout_redirect_uri`.

### Helpers

- `getToken(params)` — exchanges form-encoded token requests at the token endpoint.
  - Accepts `tokenUrl`, `grantType` (see `GrantType`), `clientId`, `clientSecret?`, `code?`, `redirectUri?`, `refreshToken?`.
  - Returns a `KeycloakTokenResponse`: `{ accessToken, tokenType?, refreshToken?, refreshExpiresIn? }`.
  - Throws `KeycloakError.http` when HTTP fails, `KeycloakError.token` when access_token missing, or `KeycloakError.config` for missing config.

- `getUserInfo(userInfoUrl, accessToken, clientId, tokenType)` — GETs the userinfo endpoint with Authorization header.
  - Returns `KeycloakUserInfo`: `{ email, isEmailVerified, username, name, clientRoles }`
  - Parses `resource_access[clientId].roles` to produce `clientRoles`.
  - Throws `KeycloakError.http` on non-OK responses.

- `GrantType` (enum)
  - `AuthorizationCode` = 'authorization_code'
  - `ClientCredentials` = 'client_credentials'
  - `RefreshToken` = 'refresh_token'

Example usage of helpers:
```adminjs-keycloak/docs/README.md#L192-220
// Example (illustrative)
const token = await getToken({
  tokenUrl: urls.token(),
  grantType: GrantType.AuthorizationCode,
  clientId,
  clientSecret,
  code,
  redirectUri,
})
const user = await getUserInfo(urls.userInfo(), token.accessToken, clientId, token.tokenType || 'Bearer')
```

---

## Types

Key types used in the addon (informational):

- `KeycloakTokenResponse`
  - `accessToken: string`
  - `tokenType?: string`
  - `refreshToken?: string`
  - `refreshExpiresIn?: number`

- `KeycloakUserInfo`
  - `email: string`
  - `isEmailVerified: boolean`
  - `username: string`
  - `name: string`
  - `clientRoles: string[]`

- `KeycloakAuthenticatePayload`
  - `code?: string`
  - `redirectUri?: string`

- `KeycloakAuthProviderConfig` extends AdminJS `AuthProviderConfig`, adding:
  - `keycloakConfig: KeycloakConfig`
  - optional custom `authenticate` override that receives `KeycloakAuthenticatePayload`

---

## Errors

The addon exports a `KeycloakError` class with useful static constructors:

- `KeycloakError.config(message?)` — configuration error (code: `KC_CONFIG_ERROR`)
- `KeycloakError.http(message?)` — HTTP-related error (code: `KC_HTTP_ERROR`)
- `KeycloakError.token(message?)` — token errors (code: `KC_TOKEN_INVALID`)
- `KeycloakError.auth(message?)` — authentication failures (code: `KC_AUTH_FAILED`)
- `KeycloakError.unknown(message?)` — unexpected errors (code: `KC_UNEXPECTED_ERROR`)
- `KeycloakError.notVerified(message?)` — user not verified (code: `KC_NOT_VERIFIED`)

When integrating, catch these errors if you need to render friendly messages or implement custom handling.

---

## Tips & Caveats

- AdminJS's default login flow is form-based and expects POST handlers for `handleLogin`. The provider prefers the authorization `code` to be submitted in form data (`opts.data`) but will also check the query string.
- The provider returns a simple `_auth` object inside `CurrentAdmin`. If you need to persist tokens or implement full token revocation/end-session semantics on the server, implement a custom route that interacts directly with Keycloak's endpoints (the `logout()` url is a client-side redirect).
- Ensure your Keycloak client is configured with the correct `redirectUri` and allowed grant types (Authorization Code + optionally Refresh Token/offline_access).

---

## Contributing

Contributions are welcome. Keep changes small, add tests for logic, and prefer descriptive logs and errors. When modifying token or userinfo flows, ensure compatibility with Keycloak's standard OpenID Connect endpoints.

---

## License

See the repository root for licensing information.
