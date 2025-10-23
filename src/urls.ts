import type { KeycloakConfig } from './types.js';

export default class Urls {
  private readonly url: string;
  private readonly clientId: string;
  private readonly realm: string;
  private readonly scopes: string[];
  private readonly redirectUri: string;
  private readonly defaultScopes = ['openid', 'profile', 'email'];

  constructor(conf: KeycloakConfig) {
    this.url = conf.keycloakUrl;
    this.clientId = conf.clientId;
    this.redirectUri = conf.redirectUri;
    this.realm = conf.realm;
    this.scopes = Array.from(new Set([...this.defaultScopes, ...(conf.scopes || [])]));
  }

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

  token() {
    return `${this.url}/realms/${this.realm}/protocol/openid-connect/token`;
  }

  userInfo() {
    return `${this.url}/realms/${this.realm}/protocol/openid-connect/userinfo`;
  }

  logout() {
    return (
      `${this.url}/realms/${this.realm}/protocol/openid-connect/logout?` +
      `client_id=${this.clientId}&` +
      `post_logout_redirect_uri=${encodeURIComponent(this.redirectUri)}`
    );
  }
}
