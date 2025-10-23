import type { AuthProviderConfig, CurrentAdmin } from 'adminjs';

export interface KeycloakTokenResponse {
  accessToken: string;
  tokenType?: string;
  refreshToken?: string;
  refreshExpiresIn?: number;
}

export interface KeycloakUserInfo {
  email: string;
  isEmailVerified: boolean;
  username: string;
  name: string;
  clientRoles: string[];
}

export interface KeycloakConfig {
  keycloakUrl: string;
  realm: string;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  scopes?: string[];
}

export interface KeycloakAuthenticatePayload {
  code?: string;
  redirectUri?: string;
}

export interface KeycloakAuthProviderConfig
  extends Omit<AuthProviderConfig<KeycloakAuthenticatePayload>, 'authenticate'> {
  keycloakConfig: KeycloakConfig;
  authenticate?: (payload: KeycloakAuthenticatePayload) => Promise<CurrentAdmin | null>;
}
