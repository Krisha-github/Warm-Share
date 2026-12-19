import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Amplify } from 'aws-amplify';
import {
  confirmResetPassword as amplifyConfirmResetPassword,
  confirmSignUp as amplifyConfirmSignUp,
  fetchAuthSession,
  resetPassword as amplifyResetPassword,
  signIn as amplifySignIn,
  signOut as amplifySignOut,
  signUp as amplifySignUp,
} from 'aws-amplify/auth';
import { clearAuthToken, setAuthToken } from '../services/api';

const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';
const USER_POOL_ID = import.meta.env.VITE_COGNITO_USER_POOL_ID;
const CLIENT_ID = import.meta.env.VITE_COGNITO_CLIENT_ID;
const VALID_ROLES = new Set(['Donor', 'NGO', 'Admin', 'WarehouseOperator']);
const MOCK_USERS = {
  Donor: 'd1',
  NGO: 'n1',
  Admin: 'mock-admin',
  WarehouseOperator: 'WH-GUWAHATI',
};

const AuthContext = createContext(null);

if (!USE_MOCK && USER_POOL_ID && CLIENT_ID) {
  Amplify.configure({
    Auth: {
      Cognito: {
        userPoolId: USER_POOL_ID,
        userPoolClientId: CLIENT_ID,
      },
    },
  });
}

function assertAuthConfigured() {
  if (!USER_POOL_ID || !CLIENT_ID) {
    throw new Error('Set VITE_COGNITO_USER_POOL_ID and VITE_COGNITO_CLIENT_ID to enable sign-in.');
  }
}

function roleFromSession(session) {
  const token = session.tokens?.idToken;
  const role = token?.payload?.['custom:role'];
  const userId = token?.payload?.sub;
  if (!token || !VALID_ROLES.has(role) || typeof userId !== 'string' || !userId) {
    clearAuthToken();
    throw new Error('Your account does not have a valid Warm Share role. Contact an administrator.');
  }
  setAuthToken(token.toString());
  return { role, userId };
}

export function AuthProvider({ children }) {
  const [role, setRole] = useState(null);
  const [userId, setUserId] = useState(null);
  const [loading, setLoading] = useState(!USE_MOCK);

  const applySession = useCallback(async () => {
    assertAuthConfigured();
    const result = roleFromSession(await fetchAuthSession());
    setRole(result.role);
    setUserId(result.userId);
    return result;
  }, []);

  useEffect(() => {
    if (USE_MOCK || !USER_POOL_ID || !CLIENT_ID) {
      setLoading(false);
      return undefined;
    }

    let active = true;
    fetchAuthSession()
      .then(session => {
        if (!active || !session.tokens?.idToken) return;
        const result = roleFromSession(session);
        setRole(result.role);
        setUserId(result.userId);
      })
      .catch(() => {
        if (active) {
          clearAuthToken();
          setRole(null);
          setUserId(null);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, []);

  useEffect(() => {
    const handleExpired = () => {
      clearAuthToken();
      setRole(null);
      setUserId(null);
    };
    window.addEventListener('auth:expired', handleExpired);
    return () => window.removeEventListener('auth:expired', handleExpired);
  }, []);

  const signIn = useCallback(async (username, password) => {
    assertAuthConfigured();
    const result = await amplifySignIn({ username, password });
    if (result.isSignedIn) {
      const session = await applySession();
      return { ...result, role: session.role };
    }
    return result;
  }, [applySession]);

  const signUpDonor = useCallback(async (email, password) => {
    assertAuthConfigured();
    return amplifySignUp({
      username: email,
      password,
      options: { userAttributes: { email } },
    });
  }, []);

  const confirmSignUp = useCallback(async (email, confirmationCode) => {
    assertAuthConfigured();
    return amplifyConfirmSignUp({ username: email, confirmationCode });
  }, []);

  const requestPasswordReset = useCallback(async email => {
    assertAuthConfigured();
    return amplifyResetPassword({ username: email });
  }, []);

  const confirmPasswordReset = useCallback(async (email, confirmationCode, newPassword) => {
    assertAuthConfigured();
    return amplifyConfirmResetPassword({
      username: email,
      confirmationCode,
      newPassword,
    });
  }, []);

  const mockLogin = useCallback(mockRole => {
    if (!USE_MOCK || !VALID_ROLES.has(mockRole)) return;
    clearAuthToken();
    setRole(mockRole);
    setUserId(MOCK_USERS[mockRole]);
  }, []);

  const signOut = useCallback(async () => {
    try {
      if (!USE_MOCK && USER_POOL_ID && CLIENT_ID) await amplifySignOut();
    } finally {
      clearAuthToken();
      setRole(null);
      setUserId(null);
    }
  }, []);

  const value = useMemo(() => ({
    role,
    userId,
    loading,
    isAuthenticated: Boolean(role && userId),
    USE_MOCK,
    signIn,
    signUpDonor,
    confirmSignUp,
    requestPasswordReset,
    confirmPasswordReset,
    mockLogin,
    signOut,
  }), [
    role,
    userId,
    loading,
    signIn,
    signUpDonor,
    confirmSignUp,
    requestPasswordReset,
    confirmPasswordReset,
    mockLogin,
    signOut,
  ]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}
