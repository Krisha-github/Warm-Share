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
import { clearAuthToken, setApiDemoSession, setAuthToken } from '../services/api';

const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';
const DEMO_ENABLED = import.meta.env.VITE_ENABLE_DEMO === 'true';
const USER_POOL_ID = import.meta.env.VITE_COGNITO_USER_POOL_ID;
const CLIENT_ID = import.meta.env.VITE_COGNITO_CLIENT_ID;
const COGNITO_CONFIGURED = Boolean(USER_POOL_ID && CLIENT_ID);
const LOCAL_MOCK_MODE = USE_MOCK && !COGNITO_CONFIGURED;
const VALID_ROLES = new Set(['Donor', 'NGO', 'Admin', 'WarehouseOperator']);
const DEMO_ROLES = new Set(['Donor', 'NGO', 'Admin']);
const MOCK_USERS = {
  Donor: 'd1',
  NGO: 'n1',
  Admin: 'mock-admin',
  WarehouseOperator: 'WH-GUWAHATI',
};

const AuthContext = createContext(null);

if (COGNITO_CONFIGURED) {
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
  if (!COGNITO_CONFIGURED) {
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
  const [realRole, setRealRole] = useState(null);
  const [realUserId, setRealUserId] = useState(null);
  const [demoSession, setDemoSession] = useState(null);
  const [loading, setLoading] = useState(COGNITO_CONFIGURED);
  const role = demoSession?.role ?? realRole;
  const userId = demoSession?.userId ?? realUserId;

  const applySession = useCallback(async () => {
    assertAuthConfigured();
    const result = roleFromSession(await fetchAuthSession());
    setDemoSession(null);
    setRealRole(result.role);
    setRealUserId(result.userId);
    return result;
  }, []);

  useEffect(() => {
    if (!COGNITO_CONFIGURED) {
      setLoading(false);
      return undefined;
    }

    let active = true;
    fetchAuthSession()
      .then(session => {
        if (!active || !session.tokens?.idToken) return;
        const result = roleFromSession(session);
        setRealRole(result.role);
        setRealUserId(result.userId);
      })
      .catch(() => {
        if (active) {
          clearAuthToken();
          setDemoSession(null);
          setRealRole(null);
          setRealUserId(null);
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
      setDemoSession(null);
      setRealRole(null);
      setRealUserId(null);
    };
    window.addEventListener('auth:expired', handleExpired);
    return () => window.removeEventListener('auth:expired', handleExpired);
  }, []);

  const signIn = useCallback(async (username, password) => {
    assertAuthConfigured();
    clearAuthToken();
    setDemoSession(null);
    setRealRole(null);
    setRealUserId(null);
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

  const startDemoSession = useCallback(async demoRole => {
    const allowedRoles = LOCAL_MOCK_MODE ? VALID_ROLES : DEMO_ROLES;
    if (!(DEMO_ENABLED || LOCAL_MOCK_MODE) || !allowedRoles.has(demoRole)) {
      throw new Error('This demo role is not available.');
    }
    if (realRole && COGNITO_CONFIGURED) await amplifySignOut();

    clearAuthToken();
    const nextSession = {
      demo: true,
      role: demoRole,
      userId: MOCK_USERS[demoRole],
    };
    setApiDemoSession(nextSession);
    setRealRole(null);
    setRealUserId(null);
    setDemoSession(nextSession);
    return nextSession;
  }, [realRole]);

  const signOut = useCallback(async () => {
    try {
      if (realRole && COGNITO_CONFIGURED) await amplifySignOut();
    } finally {
      clearAuthToken();
      setDemoSession(null);
      setRealRole(null);
      setRealUserId(null);
    }
  }, [realRole]);

  const value = useMemo(() => ({
    role,
    userId,
    loading,
    isDemo: Boolean(demoSession),
    demoSession,
    demoEnabled: DEMO_ENABLED,
    localMockMode: LOCAL_MOCK_MODE,
    cognitoConfigured: COGNITO_CONFIGURED,
    isAuthenticated: Boolean(role && userId),
    signIn,
    signUpDonor,
    confirmSignUp,
    requestPasswordReset,
    confirmPasswordReset,
    startDemoSession,
    signOut,
  }), [
    role,
    userId,
    loading,
    demoSession,
    signIn,
    signUpDonor,
    confirmSignUp,
    requestPasswordReset,
    confirmPasswordReset,
    startDemoSession,
    signOut,
  ]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}
