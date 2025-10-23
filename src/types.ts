import type { AuthProviderConfig, CurrentAdmin } from 'adminjs';

/**
 * Response from Keycloak token endpoint.
 */
export interface KeycloakTokenResponse {
  /** Access token (typically a JWT). */
  accessToken: string;
  /** Token type (usually "Bearer"). */
  tokenType?: string;
  /** Refresh token, if issued. */
  refreshToken?: string;
  /** Time in seconds until the refresh token expires. */
  refreshExpiresIn?: number;
}

/**
 * Basic user info returned by Keycloak (userinfo endpoint).
 */
export interface KeycloakUserInfo {
  email: string;
  isEmailVerified: boolean;
  username: string;
  name: string;
  /** Roles assigned to the user for the client. */
  clientRoles: string[];
}

/**
 * Configuration required to connect to a Keycloak realm.
 */
export interface KeycloakConfig {
  /** Base Keycloak URL, e.g. "https://auth.example.com". */
  keycloakUrl: string;
  realm: string;
  clientId: string;
  clientSecret: string;
  /** Redirect URI registered in Keycloak for this client. */
  redirectUri: string;
  /** OAuth scopes to request (optional). */
  scopes?: string[];
}

/**
 * Payload provided to the auth provider when authenticating.
 */
export interface KeycloakAuthenticatePayload {
  /** Authorization code from the authorization server. */
  code?: string;
  /** Redirect URI used in the auth flow. */
  redirectUri?: string;
}

/**
 * AdminJS auth provider config with Keycloak settings.
 * Extends the standard AuthProviderConfig but allows a custom authenticate handler.
 */
export interface KeycloakAuthProviderConfig
  extends Omit<AuthProviderConfig<KeycloakAuthenticatePayload>, 'authenticate'> {
  keycloakConfig: KeycloakConfig;
  /**
   * Optional custom authenticate function.
   * Receives the authenticate payload and should return a CurrentAdmin or null.
   */
  authenticate?: (payload: KeycloakAuthenticatePayload) => Promise<CurrentAdmin | null>;
}
