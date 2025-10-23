import { KeycloakAuthProvider } from './provider.js';

/**
 * @module @adminjs/keycloak
 *
 * Minimal Keycloak authentication provider for AdminJS.
 *
 * Usage:
 * import { KeycloakAuthProvider } from '@adminjs/keycloak'
 *
 * const provider = new KeycloakAuthProvider({
 *   url: 'https://keycloak.example',
 *   realm: 'your-realm',
 *   clientId: 'your-client-id',
 *   clientSecret: 'your-client-secret',
 *   redirectUri: 'http://localhost:3000',
 * })
 *
 * const adminJs = new AdminJS({
 *   rootPath: '/admin',
 *   auth: { provider },
 * })
 *
 * Configuration uses standard Keycloak client options.
 */

export default KeycloakAuthProvider;
