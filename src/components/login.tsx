import React, { useEffect, useState } from 'react';
import { Box, H1, Loader, Button } from '@adminjs/design-system';

/**
 * This component overrides the default AdminJS Login screen.
 * It reads the authorization URL injected by the KeycloakAuthProvider
 * and redirects the user to the Keycloak server only when the button is clicked.
 */
const KeycloakLogin = () => {
  const [isProcessingCode, setIsProcessingCode] = useState(false);
  const [processingError, setProcessingError] = useState(false);

  useEffect(() => {
    // 1. Check if we are being called back from Keycloak with the 'code' query parameter
    const urlParams = new URLSearchParams(window.location.search);
    const code = urlParams.get('code');

    if (code) {
      console.log('Authorization code found in URL:', code);
      setIsProcessingCode(true);

      // Set a timeout to handle cases where authentication might fail
      const timeoutId = setTimeout(() => {
        console.error('Authentication timeout - processing took too long');
        setIsProcessingCode(false);
        setProcessingError(true);
      }, 10000); // 10 second timeout

      // Clear timeout if component unmounts
      return () => clearTimeout(timeoutId);
    }

    // No auto redirect here!
    // Only log for debugging.
    const keycloakConfig = (window as any).__APP_STATE__?.keycloak;
    const authUrl = keycloakConfig?.authUrl;
    console.log('--- Keycloak Redirect Status ---');
    console.log('Injected Auth URL:', authUrl);

    if (!authUrl) {
      console.error(
        'ERROR: Keycloak Authorization URL is missing. Check your KeycloakAuthProvider.getUiProps() implementation.'
      );
    }
  }, []);

  // --- Rendering UI based on state ---

  if (isProcessingCode) {
    return (
      <Box
        variant="card"
        flexGrow={1}
        justifyContent="center"
        alignItems="center"
        height="100vh"
        style={{ textAlign: 'center' }}
      >
        <Loader />
        <H1 mt="lg">Processing Keycloak Login...</H1>
        <p>Completing the authorization process after Keycloak redirect.</p>
      </Box>
    );
  }

  if (processingError) {
    return (
      <Box
        variant="card"
        flexGrow={1}
        justifyContent="center"
        alignItems="center"
        height="100vh"
        style={{ textAlign: 'center' }}
      >
        <H1>Authentication Error</H1>
        <p>There was an issue processing your login. Please try again.</p>
        <Button
          mt="lg"
          variant="primary"
          onClick={() => {
            setProcessingError(false);
            window.location.href = window.location.pathname; // Refresh to login state
          }}
        >
          Try Again
        </Button>
      </Box>
    );
  }

  const keycloakConfig = (window as any).__APP_STATE__?.keycloak;
  const authUrl = keycloakConfig?.authUrl;

  const handleSignIn = () => {
    if (authUrl) {
      window.location.href = authUrl;
    }
  };

  return (
    <Box
      variant="gray"
      flexGrow={1}
      display="flex"
      justifyContent="center"
      alignItems="center"
      height="80vh"
      style={{ textAlign: 'center' }}
    >
      <Box>
        <H1>Welcome to AdminJS</H1>
        <Button mt="xl" size="lg" variant="primary" onClick={handleSignIn} disabled={!authUrl}>
          Sign in with Keycloak
        </Button>
      </Box>
    </Box>
  );
};

export { KeycloakLogin };
