# @gugupy/adminjs-keycloak

Keycloak authentication provider for AdminJS.

> **⚠️ Compatibility Note**: This package has been tested and verified to work with the `@adminjs/express` plugin only. While it may work with other AdminJS plugins (Fastify, Hapi, etc.), it has not been tested with those frameworks. If you use this package with other plugins, please test thoroughly and report any issues.

## Installation

```bash
npm install @gugupy/adminjs-keycloak
```

## Usage

### Basic Configuration

```typescript
import KeycloakAuthProvider, { authenticateKeycloak } from '@gugupy/adminjs-keycloak';

// Configure the auth provider
const authProvider = new KeycloakAuthProvider({
  authenticate: authenticateKeycloak,
  keycloakConfig: {
    keycloakUrl: 'https://your-keycloak-server.com',
    realm: 'your-realm',
    clientId: 'your-client-id',
    clientSecret: 'your-client-secret',
    redirectUri: 'http://localhost:3000/admin/login', 
  },
});
```

### Express Middleware Configuration

**Important**: This configuration is specifically for Express.js applications using `@adminjs/express`. You need to add a custom middleware to handle the Keycloak OAuth callback. This middleware intercepts the authorization code from Keycloak and converts it to a POST request that AdminJS can process:

```typescript
import express from 'express';
import AdminJSExpress from '@adminjs/express';

const app = express();

// ... your AdminJS setup ...

// Add a custom middleware to handle Keycloak OAuth callback (GET request with code)
app.get(admin.options.rootPath + '/login', async (req, res, next) => {
  
  // Check if this is a Keycloak callback with authorization code
  if (req.query.code) {
    console.log('Found authorization code, creating form to POST to AdminJS...');
    
    // Instead of handling authentication manually, create a form that POSTs to AdminJS
    // This way AdminJS handles the session properly
    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Processing Login...</title>
      </head>
      <body>
        <div style="text-align: center; margin-top: 50px;">
          <h2>Processing your login...</h2>
          <p>Please wait while we complete your authentication.</p>
        </div>
        <form id="loginForm" method="POST" action="${admin.options.rootPath}/login" style="display: none;">
          <input type="hidden" name="code" value="${req.query.code}" />
          <input type="hidden" name="redirectUri" value="${req.protocol}://${req.get('host')}${admin.options.rootPath}/login" />
        </form>
        <script>
          document.getElementById('loginForm').submit();
        </script>
      </body>
      </html>
    `;
    
    return res.send(html);
  }
  
  // If no code, continue to the normal AdminJS login flow
  next();
});

app.get(admin.options.logoutPath, async (req, res) => {
  // Destroy the session and redirect to the login page
  const logoutUrl = await provider.handleLogout({ req, res });
  console.log('Logout URL:', logoutUrl);
  const session = (req as any).session;

  if (session && typeof session.destroy === 'function') {
    session.destroy(() => {
      res.redirect(logoutUrl);
    });
  } else {
    res.redirect(logoutUrl);
  }
});
```

> **Why this middleware is needed**: Keycloak redirects back with a GET containing the authorization code, while AdminJS expects a POST — this middleware converts the code into an automatic POST so AdminJS can complete authentication. For logout, destroy the AdminJS session and redirect to Keycloak's logout URL (for example via provider.handleLogout) to fully sign the user out.


### Example — complete working implementation

For a full, ready-to-run example that shows configuration, the Express middleware for handling Keycloak callbacks, and logout handling, check the example repository below. It contains the complete source code, setup instructions, and required environment variables to run locally.
[Example](https://github.com/gugupy/adminjs-express-keycloak.git)


### Configuration Options

| Option | Description | Required |
|--------|-------------|----------|
| `keycloakUrl` | Base URL of your Keycloak server | ✅ |
| `realm` | Keycloak realm name | ✅ |
| `clientId` | Client ID registered in Keycloak | ✅ |
| `clientSecret` | Client secret (for confidential clients) | ✅ |
| `redirectUri` | Base URL of your AdminJS application | ✅ |

### Authentication Flow

1. User visits AdminJS login page
2. Custom login component redirects to Keycloak
3. User authenticates with Keycloak
4. Keycloak redirects back with authorization code
5. Provider exchanges code for tokens
6. User session is established in AdminJS

### Demo

Watch the authentication flow in action:

<video width="100%" controls>
  <source src="./auth-flow.mp4" type="video/mp4">
  Your browser does not support the video tag.
</video>

*The animation demonstrates the complete Keycloak OAuth flow integration with AdminJS, showing the user experience from login button click to successful authentication.*

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for development setup and guidelines.

## License

ISC
