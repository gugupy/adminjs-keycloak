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
 * Request an OAuth2 token using various grant types (form-encoded).
 *
 * @param params - Parameters for the token request.
 * @param params.tokenUrl - The token endpoint URL.
 * @param params.grantType - The grant type (one of GrantType).
 * @param params.clientId - The client ID.
 * @param params.clientSecret - Optional client secret (required for some grant types).
 * @param params.code - Authorization code (required for authorization_code grant).
 * @param params.redirectUri - Redirect URI (required for authorization_code grant).
 * @param params.refreshToken - Refresh token (required for refresh_token grant).
 * @returns KeycloakTokenResponse.
 * @throws Error when the HTTP request fails or the response does not contain an access_token.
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
    throw KeycloakError.http(`HTTP error ${res.status} - ${res.statusText}`);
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
 * Retrieve user info / protected resource using a Bearer access token.
 *
 * @param userInfoUrl - The endpoint to fetch user information from.
 * @param accessToken - The OAuth2 access token (Bearer).
 * @param accept - Optional Accept header (defaults to application/json).
 * @param tokenType - The token type (Bearer).
 * @returns KeycloakUserInfo.
 * @throws Error when the HTTP request fails.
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
    const message = `HTTP error ${res.status}- ${res.statusText}`;
    console.log(message);
    throw KeycloakError.http(message);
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
