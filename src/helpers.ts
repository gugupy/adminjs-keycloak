import { KeycloakError } from './errors.js';
import type { KeycloakTokenResponse, KeycloakUserInfo } from './types.js';

/**
 * Enum representing supported OAuth2 grant types.
 */
export enum GrantType {
  AuthorizationCode = 'authorization_code',
  ClientCredentials = 'client_credentials',
  RefreshToken = 'refresh_token',
}

/**
 * Request an OAuth2 token via form-encoded POST.
 *
 * Required params vary by grantType:
 * - authorization_code: code, redirectUri, clientSecret
 * - client_credentials: clientSecret
 * - refresh_token: refreshToken, clientSecret
 *
 * @param params Request parameters.
 * @returns KeycloakTokenResponse
 * @throws KeycloakError on invalid config, HTTP error, or missing access_token.
 */
export async function getToken(params: {
  tokenUrl: string;
  grantType: GrantType;
  clientId: string;
  clientSecret?: string;
  code?: string;
  redirectUri?: string;
  refreshToken?: string;
}): Promise<KeycloakTokenResponse> {
  const { tokenUrl, grantType, clientId, clientSecret, code, redirectUri, refreshToken } = params;

  const body = new URLSearchParams({ client_id: clientId, grant_type: grantType });

  switch (grantType) {
    case GrantType.AuthorizationCode:
      if (!code || !redirectUri || !clientSecret) throw KeycloakError.config();
      body.append('code', code);
      body.append('redirect_uri', redirectUri);
      body.append('client_secret', clientSecret);
      break;

    case GrantType.ClientCredentials:
      if (!clientSecret) throw KeycloakError.config();
      body.append('client_secret', clientSecret);
      break;

    case GrantType.RefreshToken:
      if (!refreshToken || !clientSecret) throw KeycloakError.config();
      body.append('refresh_token', refreshToken);
      body.append('client_secret', clientSecret);
      break;

    default:
      throw KeycloakError.config();
  }

  const headers = {
    'Content-Type': 'application/x-www-form-urlencoded',
    Accept: 'application/json',
  };

  const res = await fetch(tokenUrl, { method: 'POST', headers, body: body.toString() });

  if (!res.ok) {
    console.error(`Token request failed: ${res.status} ${res.statusText}`);
    throw KeycloakError.auth('Unable to sign in. Please try again.');
  }

  const raw = await res.json();

  if (!raw.access_token) throw KeycloakError.token('No access_token in response');

  return {
    accessToken: raw.access_token,
    tokenType: raw.token_type,
    refreshToken: raw.refresh_token,
    refreshExpiresIn: raw.refresh_expires_in,
  };
}

/**
 * Fetch user info using an access token.
 *
 * @param userInfoUrl - Endpoint to fetch user info from.
 * @param accessToken - OAuth2 access token.
 * @param clientId - Client ID to read client roles.
 * @param tokenType - Token type (e.g., "Bearer").
 * @returns KeycloakUserInfo
 * @throws KeycloakError on HTTP error.
 */
export async function getUserInfo(
  userInfoUrl: string,
  accessToken: string,
  clientId: string,
  tokenType: string
): Promise<KeycloakUserInfo> {
  const headers: Record<string, string> = {
    Authorization: `${tokenType} ${accessToken}`,
    Accept: 'application/json',
  };

  const res = await fetch(userInfoUrl, {
    method: 'GET',
    headers,
  });

  if (!res.ok) {
    console.error(`User info fetch failed: ${res.status} ${res.statusText}`);
    throw KeycloakError.auth('Unable to sign in. Please try again.');
  }

  const data = await res.json();

  return {
    email: data.email,
    isEmailVerified: data.email_verified,
    username: data.preferred_username,
    name: data.name,
    clientRoles: data.resource_access?.[clientId]?.roles || [],
  };
}
