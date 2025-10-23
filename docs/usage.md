# Usage — adminjs-keycloak

This document shows how to integrate the `KeycloakAuthProvider` with AdminJS, includes working code examples for an Express setup, and lists common troubleshooting steps and recommendations.

You will find:
- Quick Start (minimal integration)
- Full Express example
- Optional: override `authenticate` to customize admin mapping
- Refresh token handling and logout
- Troubleshooting and common errors

---

## Quick Start

1. Install the package and its peer dependencies (AdminJS, an HTTP framework like `express`, etc).
2. Create a Keycloak client configured for OpenID Connect (Authorization Code flow). Ensure the `redirectUri` you provide to the provider is allowed in the Keycloak client.
3. Instantiate `KeycloakAuthProvider` and pass it as the auth provider to AdminJS.

Example (minimal, illustrative):

```adminjs-keycloak/docs/usage.md#L1-20
import AdminJS from 'adminjs'
import express from 'express'
import AdminJSExpress from '@adminjs/express'
import KeycloakAuthProvider from '@adminjs/keycloak'

const keycloakConfig = {
  keycloakUrl: 'https://your-keycloak.example.com',
  realm: 'my-realm',
  clientId: 'admin-client',
  clientSecret: 'super-secret',
  redirectUri: 'https://your-admin.example.com/admin/login',
  scopes: ['offline_access'], // optional
}

const authProvider = new KeycloakAuthProvider({ keycloakConfig })

const adminJs = new AdminJS({
  databases: [],
  rootPath: '/admin',
  auth: { provider: authProvider },
})
```

---

## Express Example (full)

This shows a minimal Express server that registers AdminJS with the `KeycloakAuthProvider`. Make sure your `redirectUri` matches the Keycloak client configuration.

```adminjs-keycloak/docs/usage.md#L21-80
// server.js
import express from 'express'
import AdminJS from 'adminjs'
import AdminJSExpress from '@adminjs/express'
import KeycloakAuthProvider from '@adminjs/keycloak'

const app = express()

const keycloakConfig = {
  keycloakUrl: 'https://auth.example.com',
  realm: 'myrealm',
  clientId: 'admin-console',
  clientSecret: process.env.KC_CLIENT_SECRET,
  redirectUri: 'https://admin.example.com/admin/login', // must be registered in Keycloak
  scopes: ['offline_access'], // optional, include for refresh tokens
}

const authProvider = new KeycloakAuthProvider({ keycloakConfig })

const adminJs = new AdminJS({
  rootPath: '/admin',
  auth: {
    provider: authProvider,
  },
})

const adminRouter = AdminJSExpress.buildRouter(adminJs)
app.use(adminJs.options.rootPath, adminRouter)

app.listen(3000, () => {
  console.log('AdminJS running at http://localhost:3000/admin')
})
```

Notes:
- `getUiProps()` returns an object containing `authProvider.authUrl`. AdminJS will surface this on its login page so users can start the Keycloak flow.
- The provider expects the authorization `code` to be submitted to `handleLogin` (AdminJS invokes `handleLogin` as a POST handler). AdminJS may include the `code` in `opts.query.code` or `opts.data.code` depending on how your flow is wired.

---

## Customizing user mapping (override `authenticate`)

If you need to map Keycloak userinfo to your application's `CurrentAdmin` differently (e.g. load roles from your DB, add custom properties), override `authenticate` in the `KeycloakAuthProvider` config.

```adminjs-keycloak/docs/usage.md#L81-140
// custom-provider.js (illustrative)
import { KeycloakAuthProvider } from '@adminjs/keycloak'

const baseProvider = new KeycloakAuthProvider({ keycloakConfig })

// You can replace `authenticate` with your own implementation.
// The default `authenticate` exchanges the code, fetches userinfo, verifies email,
// and returns a CurrentAdmin with `_auth` tokens and user fields.
baseProvider.authenticate = async function (payload) {
  // call the original if you want to reuse it
  const currentAdmin = await KeycloakAuthProvider.prototype['authenticate'].call(this, payload)

  if (!currentAdmin) return null

  // Example: enrich with application roles from your DB
  const appRoles = await lookupAppRolesByEmail(currentAdmin.email)
  return { ...currentAdmin, appRoles }
}

export default baseProvider
```

Important:
- When you override `authenticate`, maintain the same return shape for `CurrentAdmin` (i.e. include `_auth` if you rely on token refresh functionality).
- The `authenticate` method receives a `KeycloakAuthenticatePayload` with `code` and `redirectUri`.

---

## Refresh tokens & background token refresh

- If your Keycloak client grants `offline_access` or issues refresh tokens, the provider's `handleRefreshToken` endpoint can be used to refresh tokens server-side.
- AdminJS does not call this automatically — you would call the refresh endpoint from a client background task or custom AdminJS component if you need long-lived sessions.

Example: how the provider uses refresh tokens internally (illustrative):

```adminjs-keycloak/docs/usage.md#L141-200
// When `handleRefreshToken` is called, provider:
// 1. Reads `context.currentAdmin._auth.refreshToken`
// 2. Calls Token endpoint with grant_type=refresh_token
// 3. Returns `{ _auth: <new tokens> }` on success or `{}` on failure
```

From the client side, you can call AdminJS's refresh endpoint (if exposed) and replace stored `_auth` tokens in the current admin state.

---

## Logout / end-session

`handleLogout()` returns a Keycloak end-session URL constructed using `Urls.logout()` — it's a URL you should redirect the browser to so Keycloak can perform SSO logout (and optionally redirect back to `post_logout_redirect_uri`).

Important:
- The provider does not automatically revoke tokens server-side. If you require server-side revocation, call the token revocation endpoint manually when logging out.

---

## Troubleshooting

Below are common errors you may encounter and recommended fixes.

1. Redirect URI mismatch (400 invalid_grant / 401)
   - Symptom: Token endpoint returns an error about redirect URI or authorization code invalid.
   - Cause: The `redirectUri` passed to Keycloak (or registered in the client) does not exactly match the one Keycloak has configured for the client.
   - Fix: Ensure `keycloakConfig.redirectUri` exactly matches the redirect URI registered in the Keycloak client (scheme, host, port, path).

2. Missing `code` in `handleLogin`
   - Symptom: When returning from Keycloak, AdminJS's `handleLogin` throws `KC_AUTH_FAILED` or your app never receives a code.
   - Cause: Authorization `code` not forwarded to AdminJS POST handler. AdminJS calls `handleLogin` as a POST handler; your client must submit `code` to that endpoint.
   - Fix: Ensure the client that receives the Keycloak redirect either:
     - Performs a POST to AdminJS's login handler including `code` in form data, or
     - Adds `code` to a form the login page submits to the backend.

3. Token endpoint returns 401 / 403
   - Symptom: `getToken` fails with `KeycloakError.http(...)` and the status indicates unauthorized.
   - Cause: Invalid `clientId`/`clientSecret`, or the client is not allowed to use the requested grant type.
   - Fix:
     - Double-check `clientId` and `clientSecret`.
     - Ensure the Keycloak client allows the Authorization Code flow and, if using refresh tokens, `offline_access` or corresponding settings.

4. `Email is not verified` (KC_NOT_VERIFIED)
   - Symptom: The provider throws `KeycloakError.notVerified('Email is not verified!')`.
   - Cause: `userinfo` returned `email_verified: false`.
   - Fix:
     - Decide whether unverified emails should be allowed. If so, you can override `authenticate` to skip the verification check and implement your own policy.
     - Alternatively, change Keycloak to mark emails as verified (not always recommended for production without email confirmation).

5. CORS or fetch issues when using the provider from browser code
   - Symptom: Browser logs CORS errors while requesting the token or userinfo endpoint from the admin client.
   - Cause: Token exchange must happen server-side. The provider and its helper functions (`getToken`, `getUserInfo`) call the Keycloak token/userinfo endpoints server-side (not from browser). If you attempt to perform token exchange in the browser, Keycloak will block cross-origin requests unless configured.
   - Fix:
     - Ensure all token exchanges happen on your server (the provider's `handleLogin`/`authenticate` logic runs server-side).
     - Only redirect the browser to Keycloak's authorization URL and send the resulting `code` back to the server for exchange.

6. `No access_token in response`
   - Symptom: `KeycloakError.token('No access_token in response')`
   - Cause: Keycloak returned a JSON response that did not include `access_token` (e.g., an error object).
   - Fix:
     - Inspect the full HTTP response returned by the token endpoint (Keycloak usually gives an `error` and `error_description`).
     - Confirm the grant type and parameters in the token request.

7. Logging and debugging tips
   - Add logging around the token exchange and userinfo steps (watch requests and responses except secret values).
   - Use Keycloak admin console or server logs to check authentication traces and client errors.
   - Temporarily enable additional scopes (`profile`, `email`) to surface more user fields while debugging.

---

## Security & best practices

- Never log client secrets or refresh tokens in production logs.
- Use HTTPS for your `redirectUri` and API endpoints.
- Limit Keycloak client credentials to only those operations required (e.g., don't give broad administrative privileges).
- Consider rotating `clientSecret` and handle errors gracefully when secrets rotate.
- If your app needs long-lived sessions, use refresh tokens securely and consider server-side storage with strict access controls.

---

## Where to look next

- Source files:
  - `src/provider.ts` — provider implementation and entry points used by AdminJS.
  - `src/helpers.ts` — `getToken`, `getUserInfo`, and `GrantType`.
  - `src/urls.ts` — `Urls` class that builds Keycloak endpoints.

If you still have problems after following this guide, include:
- The full error message (do not include secrets),
- Relevant `keycloakConfig` fields (except `clientSecret`),
- What Keycloak client settings you used (redirect URIs, allowed flows),
and I can help you debug further.