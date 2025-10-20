import { KeycloakAuthProvider, authenticateKeycloak } from './provider.js';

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
 * import { KeycloakAuthProvider, authenticateKeycloak } from '@adminjs/keycloak'
 * ```
 *
 * It exposes an authentication provider class and middleware function that integrate
 * Keycloak identity provider with AdminJS authentication system.
 *
 * - {@link KeycloakAuthProvider} - Main authentication provider class
 * - {@link authenticateKeycloak} - Middleware function for Keycloak authentication
 * - {@link KeycloakLoginComponent} - Login component for Keycloak authentication
 *
 * ## Basic Example
 *
 * ```js
 * import AdminJS from 'adminjs'
 * import KeycloakAuthProvider, { authenticateKeycloak } from '@gugupy/adminjs-keycloak';
 *
 * const keycloakConfig = {
 *   authenticate: authenticateKeycloak,
 *   keycloakConfig: {
 *     keycloakUrl: 'https://your-keycloak-server.com',
 *     realm: 'your-realm',
 *     clientId: 'your-client-id',
 *     clientSecret: 'your-client-secret',
 *     adminJsUrl: 'http://localhost:3000',
 *   },
 * }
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
export { authenticateKeycloak };
