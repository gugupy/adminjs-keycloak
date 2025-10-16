/**
 * Keycloak Authorization Flow - Required Client Info
 *
 * To perform the Authorization Code Flow with Keycloak, you need the following client information:
 */

type KeycloakClientConfig = {
  clientId: string; // The client ID registered in Keycloak
  clientSecret: string; // The client secret (if using confidential clients)
  realm: string; // The Keycloak realm name
  authServerUrl: string; // The base URL of the Keycloak server (e.g., https://keycloak.example.com/auth)
  redirectUri: string; // The redirect URI registered in Keycloak for your client
  scopes?: string[]; // Optional: Scopes to request (e.g., ['openid', 'profile', 'email'])
};

export type { KeycloakClientConfig };
