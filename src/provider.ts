/* eslint-disable @typescript-eslint/no-explicit-any */
import { BaseAuthProvider } from 'adminjs';
import type {
  AuthenticatePayload,
  AuthProviderConfig,
  LoginHandlerOptions,
  RefreshTokenHandlerOptions,
  CurrentAdmin,
} from 'adminjs';

export interface KeycloakAuthenticatePayload extends AuthenticatePayload {
  code?: string;
  redirectUri?: string;
}

export interface KeycloakAuthProviderConfig
  extends AuthProviderConfig<KeycloakAuthenticatePayload> {
  keycloakConfig: {
    keycloakUrl: string;
    realm: string;
    clientId: string;
    clientSecret: string;
    redirectUri: string;
  };
}

/**
 * KeycloakAuthProvider
 *
 * Lightweight AdminJS auth provider addon for Keycloak.
 *
 * Exposes:
 * - getUiProps(): returns Keycloak auth URL
 * - handleLogin(): exchanges an authorization code via the provided authenticate()
 * - handleLogout(): returns a Keycloak logout URL for client redirect
 * - handleRefreshToken(): refreshes tokens using a refresh token
 *
 * @param authenticate Authentication function (e.g. authenticateKeycloak)
 * @param keycloakConfig Keycloak settings: { keycloakUrl, realm, clientId, clientSecret, redirectUri }
 */
class KeycloakAuthProvider extends BaseAuthProvider {
  protected readonly keycloakConfig: KeycloakAuthProviderConfig['keycloakConfig'];
  protected readonly authenticate: KeycloakAuthProviderConfig['authenticate'];

  constructor({ authenticate, keycloakConfig }: KeycloakAuthProviderConfig) {
    super();
    this.authenticate = authenticate;
    this.keycloakConfig = keycloakConfig;
  }

  /**
   * Return UI props for the AdminJS login page containing a Keycloak auth URL.
   * @returns {{ keycloak: { authUrl: string } }}
   */
  public override getUiProps(): Record<string, any> {
    const { keycloakUrl, realm, clientId, redirectUri } = this.keycloakConfig;

    const authUrl =
      `${keycloakUrl}/realms/${realm}/protocol/openid-connect/auth?` +
      `client_id=${clientId}&` +
      `redirect_uri=${encodeURIComponent(redirectUri)}&` +
      `response_type=code&` +
      `scope=openid profile email`;

    return {
      authProvider: {
        authUrl,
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
   * @param {any} context
   * @returns {Promise<CurrentAdmin|null>}
   */
  override async handleLogin(
    opts: LoginHandlerOptions,
    context: any
  ): Promise<CurrentAdmin | null> {
    const { data = {}, query = {} } = opts;

    const code = (query.code || data.code) as string | undefined;

    if (code) {
      const redirectUri = (data.redirectUri as string) || `${this.keycloakConfig.redirectUri}`;
      try {
        const result = await this.authenticate(
          { code, redirectUri },
          { ...context, keycloakConfig: this.keycloakConfig }
        );
        return result;
      } catch (error) {
        console.error('Authentication threw an error:', error);
        return null;
      }
    }

    console.log('No authorization code found in query params or POST data');
    return null;
  }

  /**
   * Returns a Keycloak end-session URL for the client to redirect to.
   *
   * Note: AdminJS does not perform the OpenID Connect end-session flow or revoke
   * Keycloak server-side sessions/tokens. Implement a custom route if you need
   * to fully sign a user out of Keycloak.
   */
  public override async handleLogout(_context?: any): Promise<any> {
    const logoutUrl =
      `${this.keycloakConfig.keycloakUrl}/realms/` +
      `${this.keycloakConfig.realm}/protocol/openid-connect/logout` +
      `?client_id=${this.keycloakConfig.clientId}` +
      `&post_logout_redirect_uri=${encodeURIComponent(this.keycloakConfig.redirectUri)}`;

    return logoutUrl;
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

    if (!refreshToken) {
      // If no refresh token, return empty object (session will not be updated)
      return {};
    }

    const tokenUrl =
      `${this.keycloakConfig.keycloakUrl}/realms/` +
      `${this.keycloakConfig.realm}/protocol/openid-connect/token`;

    const tokenBody = {
      grant_type: 'refresh_token',
      client_id: this.keycloakConfig.clientId,
      refresh_token: refreshToken,
    };

    const response = await fetch(tokenUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams(tokenBody),
    });

    const newTokens = await response.json();
    return {
      _auth: {
        accessToken: newTokens.accessToken,
        refreshToken: newTokens.refreshToken,
      },
    };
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
 * @param {any} [context] - Should include keycloakConfig when calling this function.
 * @returns {Promise<CurrentAdmin|null>}
 */
export const authenticateKeycloak = async (
  payload: KeycloakAuthenticatePayload,
  context?: any
): Promise<CurrentAdmin | null> => {
  const { keycloakConfig } = context || {};
  if (!keycloakConfig) {
    throw new Error('Keycloak configuration missing in context.');
  }

  const { keycloakUrl, realm, clientId, clientSecret } = keycloakConfig;

  if (!keycloakUrl || !realm || !clientId || !clientSecret) {
    throw new Error(
      'Incomplete Keycloak configuration. keycloakUrl, realm, clientId and clientSecret are required.'
    );
  }

  const { code, redirectUri } = payload || {};
  if (!code || !redirectUri) {
    // Nothing to do unless we have an authorization code and redirect URI
    return null;
  }

  const tokenUrl = `${keycloakUrl}/realms/${realm}/protocol/openid-connect/token`;
  const params = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    grant_type: 'authorization_code',
    code,
    redirect_uri: redirectUri,
  });

  try {
    const tokenResponse = await fetch(tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params,
    });

    if (!tokenResponse.ok) {
      // Try to read body for debugging, but don't throw
      let errorText: string | undefined;
      try {
        errorText = await tokenResponse.text();
      } catch (readErr) {
        console.error('Failed to read Keycloak token response body:', readErr);
      }
      console.error('Keycloak token exchange failed:', {
        status: tokenResponse.status,
        statusText: tokenResponse.statusText,
        body: errorText,
        headers: Object.fromEntries(tokenResponse.headers.entries()),
      });
      return null;
    }

    const tokenData: any = await tokenResponse.json().catch(err => {
      console.error('Failed to parse Keycloak token response as JSON:', err);
      return null;
    });

    if (!tokenData) return null;

    const access_token = tokenData.access_token ?? tokenData.accessToken;
    const refresh_token = tokenData.refresh_token ?? tokenData.refreshToken;

    if (!access_token) {
      console.error('No access token returned from Keycloak token endpoint.', tokenData);
      return null;
    }

    // Attempt to fetch userinfo to obtain an email (fall back to preferred_username)
    let userEmail: string | undefined;
    let title: string = 'Keycloak User';
    try {
      const userInfoUrl = `${keycloakUrl}/realms/${realm}/protocol/openid-connect/userinfo`;
      const userInfoResponse = await fetch(userInfoUrl, {
        headers: {
          Authorization: `Bearer ${access_token}`,
        },
      });

      if (userInfoResponse.ok) {
        const userInfo: any = await userInfoResponse.json().catch(err => {
          console.warn('Failed to parse userinfo response as JSON:', err);
          return null;
        });
        if (userInfo) {
          userEmail = userInfo.email ?? userInfo.preferred_username;
          try {
            // Prefer client roles scoped to this client
            const clientRoles = userInfo?.resource_access?.[clientId]?.roles;
            if (Array.isArray(clientRoles) && clientRoles.length > 0) {
              title = clientRoles[0];
            } else {
              title = 'Keycloak User';
            }
            // Log roles for debugging in a safe way
            if (Array.isArray(clientRoles)) {
              console.log('Client roles:', clientRoles.join(', '));
            } else {
              console.log('Client roles:', clientRoles);
            }
          } catch (e) {
            console.log('Error fetching roles:', e);
            title = 'Keycloak User';
          }
        }
      } else {
        // Non-fatal: userinfo endpoint may not be accessible depending on Keycloak settings
        const uiErrText = await userInfoResponse.text().catch(() => undefined);
        console.warn('Userinfo request was not successful:', {
          status: userInfoResponse.status,
          statusText: userInfoResponse.statusText,
          body: uiErrText,
        });
      }
    } catch (userInfoError) {
      console.warn('Could not fetch user info:', userInfoError);
    }

    const currentAdmin: CurrentAdmin = {
      // CurrentAdmin.email expects a string; provide empty string when unknown
      email: userEmail ?? '',
      title: title,
      _auth: {
        accessToken: access_token,
        refreshToken: refresh_token,
      },
    };

    return currentAdmin;
  } catch (error) {
    console.error('Authentication error:', error);
    return null;
  }
};

export { KeycloakAuthProvider };
