# API Reference — @adminjs/keycloak

This document describes the public API exposed by the `@adminjs/keycloak` addon: classes, helper functions, types, and errors you can use when integrating Keycloak (OpenID Connect) with AdminJS.

Contents
- Overview
- Exports
- `KeycloakAuthProvider` — class
  - Constructor
  - Public methods
  - Notes about `authenticate`
- `Urls` — class
- Helpers
  - `getToken`
  - `getUserInfo`
  - `GrantType` (enum)
- Types
- Errors
- Examples
- Behavior & integration notes

---

## Overview

`@adminjs/keycloak` provides a small, focused AdminJS authentication provider implementing the standard OpenID Connect Authorization Code flow with optional refresh token handling. It performs server-side token exchanges and userinfo retrieval and returns an AdminJS `CurrentAdmin` object containing basic user fields and an `_auth` object with tokens.

The implementation is intentionally minimal so you can:
- Use it as-is for simple setups, or
- Override `authenticate` to map Keycloak users into your own admin model.

---

## Exports

The package exports:
- Default export: `KeycloakAuthProvider` (class)
- Named export: `{ KeycloakAuthProvider }`
- Internals useful for customization:
  - `Urls` (class)
  - `getToken`, `getUserInfo` (functions)
  - `GrantType` (enum)
  - Types: `KeycloakTokenResponse`, `KeycloakUserInfo`, `KeycloakConfig`, `KeycloakAuthenticatePayload`, `KeycloakAuthProviderConfig`
  - `KeycloakError` (class with static constructors)

---

## KeycloakAuthProvider (class)

`KeycloakAuthProvider` extends AdminJS's `BaseAuthProvider` and implements the handlers AdminJS expects (`getUiProps`, `handleLogin`, `handleLogout`, `handleRefreshToken`). It orchestrates code -> token exchange and userinfo lookup.

Constructor
- `new KeycloakAuthProvider({ keycloakConfig })`
  - `keycloakConfig` (required) — See `KeycloakConfig` in Types below.

Public methods (overrides / used by AdminJS)
- `getUiProps(): Record<string, any>`
  - Returns UI props for the AdminJS login UI.
  - Contains: `authProvider.authUrl` — URL to redirect users to Keycloak's authorization endpoint (built with `Urls.auth()`).
- `handleLogin(opts: LoginHandlerOptions, _context?: any): Promise<CurrentAdmin | null>`
  - Expected to be invoked by AdminJS during login POST handling.
  - Looks for `code` in `opts.query.code` or `opts.data.code`.
  - Exchanges `code` for tokens and then calls the userinfo endpoint to build a `CurrentAdmin`.
  - Returns `CurrentAdmin` or `null`.
- `handleLogout(_context?: any): Promise<any>`
  - Returns Keycloak end-session URL (client should redirect the browser to this URL to complete logout).
  - Note: This does NOT perform server-side token revocation.
- `handleRefreshToken(opts: RefreshTokenHandlerOptions, context?: any): Promise<any>`
  - Reads `context.currentAdmin._auth.refreshToken` (if present) and exchanges it at the token endpoint using grant type `refresh_token`.
  - Returns `{ _auth: <newTokens> }` on success, or `{}` on failure.

Private / internal
- `authenticate(payload: KeycloakAuthenticatePayload): Promise<CurrentAdmin | null>`
  - Exchanges the authorization code for tokens (`getToken`) and then calls `getUserInfo`.
  - Verifies `email_verified` and returns a `CurrentAdmin` object with shape:
    - `title`: derived from `name` or `username`
    - `_auth`: the token response
    - other user fields returned by `getUserInfo`
  - The class supports providing a custom `authenticate` via the `KeycloakAuthProviderConfig` if you need to map user info differently (see Types).

Notes about overriding `authenticate`
- The provider configuration type allows you to provide a custom `authenticate` function. If you override it, keep the return shape consistent with AdminJS `CurrentAdmin` expectations (especially if you want `handleRefreshToken` to work: preserve `_auth` with `refreshToken`).

---

## Urls (class)

`Urls` is a small utility that builds Keycloak endpoint URLs given a `KeycloakConfig`.

Constructor:
- `new Urls(conf: KeycloakConfig)`

Methods:
- `auth(): string`
  - Returns the authorization URL:
    - `${keycloakUrl}/realms/${realm}/protocol/openid-connect/auth?...`
  - Includes `client_id`, `response_type=code`, `redirect_uri` (encoded) and `scope`.
  - Scopes default to `['openid','profile','email']` plus any additional scopes provided in config.
- `token(): string`
  - Returns the token endpoint URL:
    - `${keycloakUrl}/realms/${realm}/protocol/openid-connect/token`
- `userInfo(): string`
  - Returns the userinfo endpoint URL:
    - `${keycloakUrl}/realms/${realm}/protocol/openid-connect/userinfo`
- `logout(): string`
  - Returns the end-session URL:
    - `${keycloakUrl}/realms/${realm}/protocol/openid-connect/logout?...`
  - Includes `client_id` and `post_logout_redirect_uri`.

---

## Helpers

These are small exported functions intended to be reused if you implement a custom `authenticate`.

getToken
- Signature:
  - `getToken(params: { tokenUrl: string; grantType: GrantType; clientId: string; clientSecret?: string; code?: string; redirectUri?: string; refreshToken?: string; }): Promise<KeycloakTokenResponse>`
- Behavior:
  - Performs a form-encoded POST to `tokenUrl` with proper `grant_type` and parameters based on `GrantType`.
  - Supported `GrantType`s:
    - `AuthorizationCode` — requires `code`, `redirectUri`, `clientSecret`.
    - `ClientCredentials` — requires `clientSecret`.
    - `RefreshToken` — requires `refreshToken`, `clientSecret`.
  - Throws:
    - `KeycloakError.config()` for missing required parameters.
    - `KeycloakError.http()` for non-OK HTTP responses.
    - `KeycloakError.token()` when the response JSON has no `access_token`.
- Returns:
  - `KeycloakTokenResponse` with fields `accessToken`, `tokenType?`, `refreshToken?`, `refreshExpiresIn?`.

getUserInfo
- Signature:
  - `getUserInfo(userInfoUrl: string, accessToken: string, clientId: string, tokenType: string): Promise<KeycloakUserInfo>`
- Behavior:
  - Sends a GET request with `Authorization: ${tokenType} ${accessToken}` and `Accept: application/json`.
  - Parses the JSON response and returns a normalized `KeycloakUserInfo`:
    - `email`, `isEmailVerified`, `username`, `name`, `clientRoles` (parsed from `resource_access?.[clientId]?.roles || []`)
  - Throws:
    - `KeycloakError.http()` if response is not OK.

GrantType (enum)
- Values:
  - `AuthorizationCode = 'authorization_code'`
  - `ClientCredentials = 'client_credentials'`
  - `RefreshToken = 'refresh_token'`

---

## Types

These are the main TypeScript interfaces used by the module (informational).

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

- `KeycloakConfig`
  - `keycloakUrl: string` — base Keycloak URL (e.g. `https://auth.example.com`)
  - `realm: string`
  - `clientId: string`
  - `clientSecret: string`
  - `redirectUri: string`
  - `scopes?: string[]` — additional scopes to request (defaults: `openid profile email`)

- `KeycloakAuthenticatePayload`
  - `code?: string`
  - `redirectUri?: string`

- `KeycloakAuthProviderConfig`
  - Extends AdminJS `AuthProviderConfig<KeycloakAuthenticatePayload>` but replaces/augments properties:
    - `keycloakConfig: KeycloakConfig` (required)
    - Optional `authenticate?: (payload: KeycloakAuthenticatePayload) => Promise<CurrentAdmin | null>` to fully customize login behavior.

---

## Errors

The module exports `KeycloakError` (extends `Error`) with several static constructors to create typed errors. Use these to provide consistent runtime error handling.

Constructors:
- `KeycloakError.config(message?)` — code `KC_CONFIG_ERROR`
- `KeycloakError.http(message?)` — code `KC_HTTP_ERROR`
- `KeycloakError.token(message?)` — code `KC_TOKEN_INVALID`
- `KeycloakError.auth(message?)` — code `KC_AUTH_FAILED`
- `KeycloakError.unknown(message?)` — code `KC_UNEXPECTED_ERROR`
- `KeycloakError.notVerified(message?)` — code `KC_NOT_VERIFIED`

Typical usage:
- Throw `KeycloakError.config()` when required configuration fields are missing.
- Catch `KeycloakError.http()` when token/userinfo endpoints return non-OK HTTP responses.
- Throw `KeycloakError.notVerified()` if your policy requires email verification and `userinfo` indicates `email_verified=false`.

---

## Examples

Minimal initialization (Express + AdminJS)
```adminjs-keycloak/docs/api.md#L401-480
import AdminJS from 'adminjs'
import express from 'express'
import AdminJSExpress from '@adminjs/express'
import KeycloakAuthProvider from '@adminjs/keycloak'

const keycloakConfig = {
  keycloakUrl: 'https://auth.example.com',
  realm: 'myrealm',
  clientId: 'admin-client',
  clientSecret: process.env.KC_SECRET,
  redirectUri: 'https://admin.example.com/admin/login',
  scopes: ['offline_access'],
}

const authProvider = new KeycloakAuthProvider({ keycloakConfig })
const adminJs = new AdminJS({ rootPath: '/admin', auth: { provider: authProvider } })

// build router and mount as usual
```

Custom `authenticate` override (illustrative)
```adminjs-keycloak/docs/api.md#L481-560
// Suppose you want to enrich the returned CurrentAdmin from a DB lookup
const baseProvider = new KeycloakAuthProvider({ keycloakConfig })

baseProvider.authenticate = async function (payload) {
  // call the provider's original behavior to get tokens + userinfo
  const current = await KeycloakAuthProvider.prototype['authenticate'].call(this, payload)

  if (!current) return null

  // Lookup application roles, preferences, or map fields to your model
  const appProfile = await myDb.findUserByEmail(current.email)
  return { ...current, appProfile }
}
```

Refreshing tokens
- Call AdminJS's refresh token handler (if you expose it in your environment) which will invoke `handleRefreshToken`.
- `handleRefreshToken` returns `{ _auth: <newTokens> }` on success. Update the client-side stored `_auth` if you keep one.

---

## Behavior & Integration Notes

- AdminJS calls `handleLogin` as a server-side POST. The provider expects the authorization `code` to be available in `opts.data.code` or `opts.query.code`.
- The token exchange must happen server-side. Do not attempt to perform token POST from the browser — it's insecure and will often fail due to CORS.
- The provider returns a `CurrentAdmin` that includes an `_auth` object with tokens; if you rely on refresh tokens, keep `_auth.refreshToken` in the returned `CurrentAdmin`.
- The `handleLogout` method returns a URL — the browser should be redirected there to complete Keycloak's end-session flow. The provider does not revoke tokens automatically.
- If you need complete server-side logout (revoke tokens, clear server-side session, etc.), implement a custom route that calls Keycloak's revocation endpoint and any local cleanup.

---

If you need more granular examples (middleware wiring, custom components for AdminJS to call the refresh endpoint, or advanced token handling), include details about your stack and desired behavior and I can provide tailored guidance.
