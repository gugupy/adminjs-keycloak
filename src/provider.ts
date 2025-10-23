/* eslint-disable @typescript-eslint/no-explicit-any */
import { BaseAuthProvider } from 'adminjs';
import type { LoginHandlerOptions, RefreshTokenHandlerOptions, CurrentAdmin } from 'adminjs';
import { KeycloakError } from './errors.js';
import { getUserInfo, getToken, GrantType } from './helpers.js';
import type { KeycloakAuthenticatePayload, KeycloakAuthProviderConfig } from './types.js';
import Urls from './urls.js';

/**
 * KeycloakAuthProvider — minimal AdminJS auth provider for Keycloak.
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
   * Handle login: exchange an authorization code for a CurrentAdmin.
   *
   * Reads code from opts.data.code or opts.query.code and uses configured redirectUri.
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
   * Return Keycloak end-session URL for client redirect.
   * AdminJS does not revoke server-side sessions or tokens.
   */
  public override async handleLogout(_context?: any): Promise<any> {
    return this.urls.logout();
  }

  /**
   * Refresh Keycloak tokens (used at AdminJS's refreshTokenPath).
   *
   * Returns an updated _auth object or an empty object when refresh is not possible.
   *
   * @param opts RefreshTokenHandlerOptions
   * @param context any - should include currentAdmin
   * @returns Promise<any>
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
   * Returns null when code or redirectUri are missing. Throws KeycloakError on
   * configuration or token/userinfo errors.
   *
   * @param {KeycloakAuthenticatePayload} payload - { code, redirectUri }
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
        throw KeycloakError.notVerified('User email is not verified!');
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
