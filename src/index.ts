import { KeycloakAuthProvider } from './provider.js';

/**
 * @module @adminjs/keycloak
 * @subcategory Addons
 * @section modules
 *
 * @classdesc
 * Addon that allows you to add Keycloak authentication to AdminJS applications.
 *
 * ## Installation
 *
 * ```sh
 * npm install @adminjs/keycloak
 * ```
 *
 * ## Usage
 *
 * ```js
 * import { KeycloakAuthProvider } from '@adminjs/keycloak'
 * ```
 *
 * It exposes an authentication provider class
 * Keycloak identity provider with AdminJS authentication system.
 *
 * - {@link KeycloakAuthProvider} - Main authentication provider class
 *
 * ## Basic Example
 *
 * ```js
 * import AdminJS from 'adminjs'
 * import KeycloakAuthProvider from '@gugupy/adminjs-keycloak';
 *
 * const keycloakConfig = {
 *     url: 'https://your-keycloak-server.com',
 *     realm: 'your-realm',
 *     clientId: 'your-client-id',
 *     clientSecret: 'your-client-secret',
 *     redirectUri: 'http://localhost:3000',
 *  }
 *
 * const authProvider = new KeycloakAuthProvider(keycloakConfig)
 *
 * const adminJs = new AdminJS({
 *   databases: [],
 *   rootPath: '/admin',
 *   auth: {
 *     provider: authProvider
 *   }
 * })
 * ```
 *
 * ## Configuration
 *
 * The Keycloak configuration object should follow the standard Keycloak client configuration
 * format. Refer to [Keycloak documentation](https://www.keycloak.org/docs/latest/securing_apps/)
 * for detailed configuration options.
 */

export default KeycloakAuthProvider;
