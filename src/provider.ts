/* eslint-disable @typescript-eslint/no-explicit-any */
import { BaseAuthProvider } from 'adminjs';
import type { LoginHandlerOptions, RefreshTokenHandlerOptions, CurrentAdmin } from 'adminjs';
import { KeycloakError } from './errors.js';
import { getUserInfo, getToken, GrantType } from './helpers.js';
import type { KeycloakAuthenticatePayload, KeycloakAuthProviderConfig } from './types.js';
import Urls from './urls.js';

/**
 * KeycloakAuthProvider
 *
 * Lightweight AdminJS auth provider addon for Keycloak.
 *
 * @param keycloakConfig Keycloak settings: { keycloakUrl, realm, clientId, clientSecret, redirectUri }
 */
class KeycloakAuthProvider extends BaseAuthProvider {
  private keycloakConfig: KeycloakAuthProviderConfig['keycloakConfig'];
  private urls: Urls;

  constructor({ keycloakConfig }: KeycloakAuthProviderConfig) {
    super();
    this.keycloakConfig = keycloakConfig;
    this.urls = new Urls(this.keycloakConfig);
  }

  /**
   * Return UI props for the AdminJS login page containing a Keycloak auth URL.
   * @returns {{ authProvider: { authUrl: string } }}
   */
  public override getUiProps(): Record<string, any> {
    return {
      authProvider: {
        authUrl: this.urls.auth(),
      },
    };
  }

  /**
   * Handle login: exchange an authorization code for a CurrentAdmin via the
   * configured authenticate function.
   *
   * Looks for code in opts.query.code or opts.data.code. Uses opts.data.redirectUri
   * if present, otherwise the provider's configured redirectUri.
   *
   * @override
   * @param {LoginHandlerOptions} opts
   * @param {any} _context
   * @returns {Promise<CurrentAdmin|null>}
   */
  override async handleLogin(
    opts: LoginHandlerOptions,
    _context?: any
  ): Promise<CurrentAdmin | null> {
    const { query = {}, data = {} } = opts;

    // Prefer looking for the authorization code in form data (opts.data).
    // AdminJS's handleLogin is called as a POST/form handler — AdminJS does not
    // support invoking handleLogin via a GET request — so the code may be
    // submitted in the request body rather than the query string.
    const code = (query.code || data.code) as string | undefined;

    if (!code) {
      throw KeycloakError.auth();
    }

    const redirectUri = this.keycloakConfig.redirectUri;
    const result = await this.authenticate({ code, redirectUri });
    return result;
  }

  /**
   * Returns a Keycloak end-session URL for the client to redirect to.
   *
   * Note: AdminJS does not perform the OpenID Connect end-session flow or revoke
   * Keycloak server-side sessions/tokens. Implement a custom route if you need
   * to fully sign a user out of Keycloak.
   */
  public override async handleLogout(_context?: any): Promise<any> {
    return this.urls.logout();
  }

  /**
   * Handler exposed at AdminJS's "refreshTokenPath" endpoint to refresh Keycloak tokens.
   *
   * Note: this endpoint is not used by AdminJS by default. To call it from the admin UI,
   * provide a custom AuthenticationBackgroundComponent (via your ComponentLoader) that
   * invokes this endpoint when you need to refresh short‑lived tokens from an external IdP.
   *
   * If no refresh token is available, an empty object is returned.
   *
   * @param opts RefreshTokenHandlerOptions - handler options (unused)
   * @param context any - should include currentAdmin
   * @returns Promise<any> Updated `_auth` object or `{}` when refresh is not possible
   */
  public override async handleRefreshToken(
    opts: RefreshTokenHandlerOptions,
    context?: any
  ): Promise<any> {
    const currentAdmin: CurrentAdmin = context?.currentAdmin;
    const refreshToken = currentAdmin?._auth?.refreshToken;

    if (!refreshToken) return {};

    try {
      const tokenUrl = this.urls.token();
      const newTokens = await getToken({
        tokenUrl,
        grantType: GrantType.RefreshToken,
        clientId: this.keycloakConfig.clientId,
        clientSecret: this.keycloakConfig.clientSecret,
        refreshToken,
      });

      return { _auth: newTokens };
    } catch (err) {
      console.error('Error refreshing token:', err);
      return {};
    }
  }

  /**
   * Exchange an authorization code for Keycloak tokens and return a CurrentAdmin.
   *
   * Requires context.keycloakConfig: { keycloakUrl, realm, clientId, clientSecret, redirectUri }.
   * If payload.code and payload.redirectUri are present, exchanges the code at the Keycloak
   * token endpoint and, on success, optionally queries the userinfo endpoint to obtain an email
   * (falls back to preferred_username). Returns a CurrentAdmin with:
   *   - email: string | undefined
   *   - title: 'Keycloak User'
   *   - _auth: { accessToken, refreshToken }
   *
   * Returns null on failure. Throws if keycloakConfig is missing.
   *
   * @param {KeycloakAuthenticatePayload} payload - Should include authorization code and redirectUri.
   * @returns {Promise<CurrentAdmin|null>}
   */
  private async authenticate(payload: KeycloakAuthenticatePayload): Promise<CurrentAdmin | null> {
    const keycloakConfig = this.keycloakConfig;

    if (!keycloakConfig) {
      throw KeycloakError.config();
    }

    const { keycloakUrl, realm, clientId, clientSecret } = keycloakConfig;

    if (!keycloakUrl || !realm || !clientId || !clientSecret) {
      throw KeycloakError.config();
    }

    const { code, redirectUri } = payload || {};
    if (!code || !redirectUri) {
      // Nothing to do unless we have an authorization code and redirect URI
      return null;
    }

    const tokenUrl = this.urls.token();

    try {
      const tokenData = await getToken({
        tokenUrl,
        grantType: GrantType.AuthorizationCode,
        clientId,
        clientSecret,
        code,
        redirectUri,
      });

      const userInfo = await getUserInfo(
        this.urls.userInfo(),
        tokenData.accessToken,
        clientId,
        'Bearer'
      );

      console.log('User Info:', userInfo);

      if (!userInfo.isEmailVerified) {
        throw KeycloakError.notVerified('Email is not verified!');
      }

      const currentAdmin: CurrentAdmin = {
        title: userInfo.name || userInfo.username || 'Keycloak User',
        _auth: tokenData,
        ...userInfo,
      };
      return currentAdmin;
    } catch (error) {
      if (error instanceof KeycloakError) throw error;
      throw KeycloakError.unknown('Failed to fetch user info');
    }
  }
}

export { KeycloakAuthProvider };
