import type { KeycloakConfig } from './types.js';

/**
 * Helper to build Keycloak OpenID Connect URLs.
 */
export default class Urls {
  private readonly url: string;
  private readonly clientId: string;
  private readonly realm: string;
  private readonly scopes: string[];
  private readonly redirectUri: string;
  private readonly defaultScopes = ['openid', 'profile', 'email'];

  /**
   * @param conf Keycloak configuration
   */
  constructor(conf: KeycloakConfig) {
    this.url = conf.keycloakUrl;
    this.clientId = conf.clientId;
    this.redirectUri = conf.redirectUri;
    this.realm = conf.realm;
    this.scopes = Array.from(new Set([...this.defaultScopes, ...(conf.scopes || [])]));
  }

  /**
   * Authorization endpoint URL (uses response_type=code).
   * @returns authorization URL
   */
  auth() {
    const scope = this.scopes.join(' ');
    return (
      `${this.url}/realms/${this.realm}/protocol/openid-connect/auth?` +
      `client_id=${this.clientId}&` +
      `response_type=code&` +
      `redirect_uri=${encodeURIComponent(this.redirectUri)}&` +
      `scope=${scope}`
    );
  }

  /**
   * Token endpoint URL.
   * @returns token URL
   */
  token() {
    return `${this.url}/realms/${this.realm}/protocol/openid-connect/token`;
  }

  /**
   * UserInfo endpoint URL.
   * @returns userinfo URL
   */
  userInfo() {
    return `${this.url}/realms/${this.realm}/protocol/openid-connect/userinfo`;
  }

  /**
   * Logout endpoint URL (includes post_logout_redirect_uri).
   * @returns logout URL
   */
  logout() {
    return (
      `${this.url}/realms/${this.realm}/protocol/openid-connect/logout?` +
      `client_id=${this.clientId}&` +
      `post_logout_redirect_uri=${encodeURIComponent(this.redirectUri)}`
    );
  }
}
