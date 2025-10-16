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
    adminJsUrl: string;
    loginPath: string;
  };
}

export const authenticateKeycloak = async (
  payload: KeycloakAuthenticatePayload,
  context?: any
): Promise<CurrentAdmin | null> => {
  const { keycloakConfig } = context || {};
  if (!keycloakConfig) {
    throw new Error('Keycloak configuration missing in context.');
  }

  const { keycloakUrl, realm, clientId, clientSecret } = keycloakConfig;
  const tokenUrl = `${keycloakUrl}/realms/${realm}/protocol/openid-connect/token`;
  console.log('Token URL:', tokenUrl);

  const params = new URLSearchParams();
  params.append('client_id', clientId);
  params.append('client_secret', clientSecret);

  if (payload.code && payload.redirectUri) {
    // --- Authorization Code Flow (Recommended) ---
    params.append('grant_type', 'authorization_code');
    params.append('code', payload.code);
    params.append('redirect_uri', payload.redirectUri);
  } else {
    return null;
  }

  try {
    const response = await fetch(tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params,
    });

    if (!response.ok) {
      // Keycloak authentication failed (e.g., bad code, wrong credentials)
      const errorText = await response.text();
      console.error('Keycloak token exchange failed:', errorText);
      console.error('Response status:', response.status);
      console.error('Response headers:', Object.fromEntries(response.headers.entries()));
      return null;
    }

    const data = await response.json();
    const { access_token, refresh_token } = data;

    // Fetch user info from Keycloak's userinfo endpoint
    let userEmail = undefined;
    try {
      const userInfoUrl = `${keycloakUrl}/realms/${realm}/protocol/openid-connect/userinfo`;
      const userInfoResponse = await fetch(userInfoUrl, {
        headers: {
          Authorization: `Bearer ${access_token}`,
        },
      });

      if (userInfoResponse.ok) {
        const userInfo = await userInfoResponse.json();
        userEmail = userInfo.email || userInfo.preferred_username || userEmail;
      }
    } catch (userInfoError) {
      console.warn('Could not fetch user info:', userInfoError);
    }

    // --- Create CurrentAdmin Object ---
    const currentAdmin: CurrentAdmin = {
      email: userEmail,
      // Store tokens and other metadata in the special _auth property
      _auth: {
        accessToken: access_token,
        refreshToken: refresh_token,
        // Add roles or permissions here if needed
      },
    };

    return currentAdmin;
  } catch (error) {
    console.error('Authentication error:', error);
    return null;
  }
};

class KeycloakAuthProvider extends BaseAuthProvider {
  protected readonly keycloakConfig: KeycloakAuthProviderConfig['keycloakConfig'];
  protected readonly authenticate: KeycloakAuthProviderConfig['authenticate'];

  constructor({ authenticate, keycloakConfig }: KeycloakAuthProviderConfig) {
    super();
    this.authenticate = authenticate;
    this.keycloakConfig = keycloakConfig;
  }

  public override getUiProps(): Record<string, any> {
    const { keycloakUrl, realm, clientId, adminJsUrl, loginPath } = this.keycloakConfig;

    const redirectUri = `${adminJsUrl}${loginPath}`;
    const authUrl =
      `${keycloakUrl}/realms/${realm}/protocol/openid-connect/auth?` +
      `client_id=${clientId}&` +
      `redirect_uri=${encodeURIComponent(redirectUri)}&` +
      `response_type=code&` +
      `scope=openid profile email`;

    return {
      keycloak: {
        authUrl,
        isConfigured: true,
      },
    };
  }

  override async handleLogin(
    opts: LoginHandlerOptions,
    context: any
  ): Promise<CurrentAdmin | null> {
    const { data = {}, query = {} } = opts;

    const code = (query.code || data.code) as string | undefined;

    if (code) {
      const redirectUri =
        (data.redirectUri as string) ||
        `${this.keycloakConfig.adminJsUrl}${this.keycloakConfig.loginPath}`;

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
    // No valid login data found
    return null;
  }

  /**
   * Handles user logout. This should invalidate the Keycloak session/token.
   */
  public override async handleLogout(_context?: any): Promise<any> {
    // AdminJS will automatically destroy its session.
    // Here you can perform Keycloak-specific logout (e.g., call end_session endpoint)
    // NOTE: This logic often requires access to the current session/token stored in context.

    // For simplicity, we just return a resolution, relying on AdminJS session destruction.
    return Promise.resolve();
  }

  /**
   * Handles refreshing the access token. This is used in the background for long sessions.
   */
  public override async handleRefreshToken(
    opts: RefreshTokenHandlerOptions,
    context?: any
  ): Promise<any> {
    // The current admin object/session state is usually available in the context.
    const currentAdmin: CurrentAdmin = context?.currentAdmin;
    const refreshToken = currentAdmin?._auth?.refreshToken; // Assuming token is stored here

    if (!refreshToken) {
      // If no refresh token, return empty object (session will not be updated)
      return {};
    }

    // Call an external function to perform the token refresh
    // This is typically handled by a utility function that uses the static keycloakConfig
    // and returns a new { accessToken, refreshToken } pair.

    // To implement: Call Keycloak token endpoint with grant_type=refresh_token

    // Mocked return:
    const newTokens = { accessToken: 'new-token', refreshToken: 'new-refresh-token' };

    // Return the updated part of the session to be merged with the current one
    return {
      _auth: {
        accessToken: newTokens.accessToken,
        refreshToken: newTokens.refreshToken,
      },
    };
  }
}

export default KeycloakAuthProvider;
export * from './types.js';
export { KeycloakLogin } from './components/login.js';
