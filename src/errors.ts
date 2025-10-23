export class KeycloakError extends Error {
  code: string;

  constructor(message: string, code = 'KC_UNKNOWN_ERROR') {
    super(message);
    this.name = this.constructor.name;
    this.code = code;
  }

  static config(message = 'Invalid Keycloak configuration') {
    return new KeycloakError(message, 'KC_CONFIG_ERROR');
  }

  static http(message = 'HTTP error') {
    return new KeycloakError(message, 'KC_HTTP_ERROR');
  }

  static token(message = 'Invalid or expired token') {
    return new KeycloakError(message, 'KC_TOKEN_INVALID');
  }

  static auth(message = 'Authentication failed!') {
    return new KeycloakError(message, 'KC_AUTH_FAILED');
  }

  static unknown(message = 'Unexpected Keycloak error') {
    return new KeycloakError(message, 'KC_UNEXPECTED_ERROR');
  }

  static notVerified(message = 'User not verified') {
    return new KeycloakError(message, 'KC_NOT_VERIFIED');
  }
}
