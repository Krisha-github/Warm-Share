/**
 * AuthContext
 *
 * Mock mode (VITE_USE_MOCK=true):  role comes from the UI switcher.
 * Production mode:                 role comes from the Cognito ID token
 *                                  claim `custom:role`; the switcher is
 *                                  absent and tree-shaken from the build.
 *
 * The token is NEVER stored here — it stays inside the Auth library.
 * setAuthToken() / clearAuthToken() in api.js are called on sign-in/out.
 */
import { createContext, useContext, useState, useCallback } from 'react';
import { setAuthToken, clearAuthToken } from '../services/api';

const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [role, setRoleState]   = useState(USE_MOCK ? 'donor' : null);
  const [userId, setUserId]    = useState(null);
  const [loading, setLoading]  = useState(false);

  /** Called by mock switcher only — stripped from prod build. */
  const setRole = USE_MOCK
    ? (r) => setRoleState(r)
    : () => {};

  /**
   * Call after Cognito sign-in with the raw ID token.
   * Decodes the JWT payload (no verification — API Gateway does that),
   * extracts custom:role, and passes the token to api.js.
   */
  const signIn = useCallback((idToken) => {
    try {
      // Decode JWT payload (base64url, middle segment)
      const payload = JSON.parse(
        atob(idToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))
      );
      const tokenRole = payload['custom:role'] ?? 'Donor';
      setRoleState(tokenRole);
      setUserId(payload.sub ?? null);
      setAuthToken(idToken);
    } catch (err) {
      console.error('AuthContext: failed to decode token', err.message);
      signOut();
    }
  }, []);

  const signOut = useCallback(() => {
    setRoleState(USE_MOCK ? 'donor' : null);
    setUserId(null);
    clearAuthToken();
  }, []);

  return (
    <AuthContext.Provider value={{ role, setRole, userId, loading, signIn, signOut, USE_MOCK }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
