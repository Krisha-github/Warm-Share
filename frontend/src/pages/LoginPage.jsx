import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import FloatingField from '../ui/FloatingField';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';

const ROLE_HOME = {
  Donor: '/donor',
  NGO: '/ngo',
  Admin: '/admin',
  WarehouseOperator: '/warehouse',
};

const DEMO_ROLES = ['Donor', 'NGO', 'Admin'];
const LOCAL_ROLES = [...DEMO_ROLES, 'WarehouseOperator'];

function safeAuthMessage(error) {
  const message = typeof error?.message === 'string' ? error.message : '';
  if (/https?:\/\/|api[_-]?key|token\s*[:=]/i.test(message)) {
    return 'Authentication could not be completed. Check your Cognito configuration.';
  }
  return message || 'Authentication could not be completed. Please try again.';
}

export default function LoginPage() {
  const {
    loading,
    demoEnabled,
    localMockMode,
    cognitoConfigured,
    signIn,
    signUpDonor,
    confirmSignUp,
    requestPasswordReset,
    confirmPasswordReset,
    startDemoSession,
  } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const reducedMotion = useReducedMotion();
  const [mode, setMode] = useState(searchParams.get('signup') === 'donor' ? 'signup' : 'signin');
  const [form, setForm] = useState({
    email: '',
    password: '',
    confirmationCode: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [demoError, setDemoError] = useState('');
  const [busy, setBusy] = useState(false);
  const demoSection = useRef(null);
  const demoRoles = localMockMode ? LOCAL_ROLES : DEMO_ROLES;

  const update = field => event => {
    setForm(current => ({ ...current, [field]: event.target.value }));
    setErrors(current => ({ ...current, [field]: '' }));
    setFormError('');
  };

  const finishLogin = useCallback(role => {
    navigate(ROLE_HOME[role] ?? '/', { replace: true });
  }, [navigate]);

  const handleDemoLogin = useCallback(async role => {
    setBusy(true);
    setDemoError('');
    try {
      await startDemoSession(role);
      finishLogin(role);
    } catch (error) {
      const message = safeAuthMessage(error);
      setDemoError(message);
      toast(message, 'error');
    } finally {
      setBusy(false);
    }
  }, [finishLogin, startDemoSession, toast]);

  useEffect(() => {
    if (searchParams.get('demo') !== 'true') return;

    const requestedRole = searchParams.get('role');
    if (demoEnabled && !loading && DEMO_ROLES.includes(requestedRole)) {
      void handleDemoLogin(requestedRole);
      return;
    }

    demoSection.current?.scrollIntoView({
      block: 'center',
      behavior: reducedMotion ? 'auto' : 'smooth',
    });
  }, [demoEnabled, handleDemoLogin, loading, reducedMotion, searchParams]);

  const validateCredentials = () => {
    const next = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      next.email = 'Enter a valid email address.';
    }
    if (form.password.length < 8) {
      next.password = 'Password must be at least 8 characters.';
    }
    return next;
  };

  const runAuth = async action => {
    setBusy(true);
    setFormError('');
    try {
      await action();
    } catch (error) {
      const message = safeAuthMessage(error);
      setFormError(message);
      toast(message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const submitSignIn = event => {
    event.preventDefault();
    const next = validateCredentials();
    setErrors(next);
    if (Object.keys(next).length) return;
    runAuth(async () => {
      const result = await signIn(form.email.trim(), form.password);
      if (result.isSignedIn) {
        finishLogin(result.role);
      } else if (result.nextStep?.signInStep === 'CONFIRM_SIGN_UP') {
        setMode('confirm-signup');
      } else {
        setFormError('Complete the additional sign-in step sent by Cognito.');
      }
    });
  };

  const submitSignUp = event => {
    event.preventDefault();
    const next = validateCredentials();
    if (form.password !== form.confirmPassword) {
      next.confirmPassword = 'Passwords do not match.';
    }
    setErrors(next);
    if (Object.keys(next).length) return;
    runAuth(async () => {
      const result = await signUpDonor(form.email.trim(), form.password);
      if (result.nextStep?.signUpStep === 'CONFIRM_SIGN_UP') {
        setMode('confirm-signup');
        toast('Check your email for the confirmation code.');
      } else {
        setMode('signin');
        toast('Account created. Sign in to continue.');
      }
    });
  };

  const submitSignUpConfirmation = event => {
    event.preventDefault();
    if (!form.confirmationCode.trim()) {
      setErrors({ confirmationCode: 'Enter the confirmation code from your email.' });
      return;
    }
    runAuth(async () => {
      await confirmSignUp(form.email.trim(), form.confirmationCode.trim());
      toast('Email confirmed. Sign in to continue.');
      setMode('signin');
    });
  };

  const submitPasswordReset = event => {
    event.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setErrors({ email: 'Enter a valid email address.' });
      return;
    }
    runAuth(async () => {
      await requestPasswordReset(form.email.trim());
      setMode('confirm-reset');
      toast('Check your email for the reset code.');
    });
  };

  const submitPasswordResetConfirmation = event => {
    event.preventDefault();
    const next = {};
    if (!form.confirmationCode.trim()) next.confirmationCode = 'Enter the reset code.';
    if (form.newPassword.length < 8) next.newPassword = 'Password must be at least 8 characters.';
    if (form.newPassword !== form.confirmPassword) next.confirmPassword = 'Passwords do not match.';
    setErrors(next);
    if (Object.keys(next).length) return;
    runAuth(async () => {
      await confirmPasswordReset(form.email.trim(), form.confirmationCode.trim(), form.newPassword);
      toast('Password updated. Sign in with your new password.');
      setMode('signin');
    });
  };

  const modeTitle = {
    signin: 'Welcome back',
    signup: 'Create a donor account',
    'confirm-signup': 'Confirm your email',
    forgot: 'Reset your password',
    'confirm-reset': 'Choose a new password',
  }[mode];

  return (
    <main className="ws-auth-page">
      <div className="ws-auth-aura ws-auth-aura--one" aria-hidden="true" />
      <div className="ws-auth-aura ws-auth-aura--two" aria-hidden="true" />
      <Link to="/" className="ws-brand ws-auth-brand">
        <span className="ws-brand__mark" aria-hidden="true">
          <svg viewBox="0 0 32 32" fill="none">
            <path d="M5 10.5 16 5l11 5.5v13L16 29 5 23.5v-13Z" />
            <path d="M5.5 11 16 16l10.5-5M16 16v12M10 8l11 5.5" />
            <path d="M11 20c1.7-2 3.4-2 5 0 1.7-2 3.4-2 5 0" />
          </svg>
        </span>
        <span>Warm Share</span>
      </Link>

      <section className="ws-auth-card" aria-labelledby="auth-title">
        <p className="ws-eyebrow">A warmer way to help</p>
        <h1 id="auth-title">{modeTitle}</h1>
        <p className="ws-auth-intro">
          {mode === 'signup'
            ? 'Join as a donor and turn useful items into timely relief.'
            : 'Sign in to continue your work with Warm Share.'}
        </p>

        <div className={`ws-auth-options${demoEnabled ? '' : ' ws-auth-options--single'}`}>
          <section className="ws-auth-section" aria-labelledby="real-auth-heading">
            <h2 id="real-auth-heading">Sign in or create an account</h2>
            {!cognitoConfigured ? (
              <p className="ws-mock-note" role="status">
                Sign-in isn't configured on this deployment, please use the demo
              </p>
            ) : (
              <>
            {mode === 'signin' && (
              <form className="ws-form" onSubmit={submitSignIn} noValidate>
                <FloatingField
                  id="login-email"
                  label="Email"
                  type="email"
                  autoComplete="email"
                  value={form.email}
                  onChange={update('email')}
                  error={errors.email}
                  required
                />
                <FloatingField
                  id="login-password"
                  label="Password"
                  type="password"
                  autoComplete="current-password"
                  value={form.password}
                  onChange={update('password')}
                  error={errors.password}
                  required
                />
                {formError && <p className="ws-form-error" role="alert">{formError}</p>}
                <button className="ws-button ws-button--indigo ws-button--wide" disabled={busy}>
                  {busy ? 'Signing in…' : 'Sign in'}
                </button>
                <div className="ws-auth-links">
                  <button type="button" onClick={() => setMode('forgot')}>Forgot password?</button>
                  <button type="button" onClick={() => setMode('signup')}>Create donor account</button>
                </div>
              </form>
            )}

            {mode === 'signup' && (
              <form className="ws-form" onSubmit={submitSignUp} noValidate>
                <FloatingField id="signup-email" label="Email" type="email" autoComplete="email"
                  value={form.email} onChange={update('email')} error={errors.email} required />
                <FloatingField id="signup-password" label="Password" type="password" autoComplete="new-password"
                  value={form.password} onChange={update('password')} error={errors.password} required />
                <FloatingField id="signup-confirm-password" label="Confirm password" type="password"
                  autoComplete="new-password" value={form.confirmPassword}
                  onChange={update('confirmPassword')} error={errors.confirmPassword} required />
                {formError && <p className="ws-form-error" role="alert">{formError}</p>}
                <button className="ws-button ws-button--butter ws-button--wide" disabled={busy}>
                  {busy ? 'Creating account…' : 'Create donor account'}
                </button>
                <div className="ws-auth-links">
                  <button type="button" onClick={() => setMode('signin')}>Already have an account? Sign in</button>
                </div>
              </form>
            )}

            {mode === 'confirm-signup' && (
              <form className="ws-form" onSubmit={submitSignUpConfirmation} noValidate>
                <p className="ws-mock-note">Enter the confirmation code sent to {form.email}.</p>
                <FloatingField id="signup-code" label="Confirmation code" inputMode="numeric"
                  value={form.confirmationCode} onChange={update('confirmationCode')}
                  error={errors.confirmationCode} required />
                {formError && <p className="ws-form-error" role="alert">{formError}</p>}
                <button className="ws-button ws-button--indigo ws-button--wide" disabled={busy}>
                  Confirm email
                </button>
                <div className="ws-auth-links">
                  <button type="button" onClick={() => setMode('signin')}>Back to sign in</button>
                </div>
              </form>
            )}

            {mode === 'forgot' && (
              <form className="ws-form" onSubmit={submitPasswordReset} noValidate>
                <FloatingField id="reset-email" label="Email" type="email" autoComplete="email"
                  value={form.email} onChange={update('email')} error={errors.email} required />
                {formError && <p className="ws-form-error" role="alert">{formError}</p>}
                <button className="ws-button ws-button--indigo ws-button--wide" disabled={busy}>
                  Send reset code
                </button>
                <div className="ws-auth-links">
                  <button type="button" onClick={() => setMode('signin')}>Back to sign in</button>
                </div>
              </form>
            )}

            {mode === 'confirm-reset' && (
              <form className="ws-form" onSubmit={submitPasswordResetConfirmation} noValidate>
                <FloatingField id="reset-code" label="Reset code" inputMode="numeric"
                  value={form.confirmationCode} onChange={update('confirmationCode')}
                  error={errors.confirmationCode} required />
                <FloatingField id="reset-new-password" label="New password" type="password"
                  autoComplete="new-password" value={form.newPassword}
                  onChange={update('newPassword')} error={errors.newPassword} required />
                <FloatingField id="reset-confirm-password" label="Confirm new password" type="password"
                  autoComplete="new-password" value={form.confirmPassword}
                  onChange={update('confirmPassword')} error={errors.confirmPassword} required />
                {formError && <p className="ws-form-error" role="alert">{formError}</p>}
                <button className="ws-button ws-button--indigo ws-button--wide" disabled={busy}>
                  Update password
                </button>
              </form>
            )}
              </>
            )}
          </section>

          {demoEnabled && (
            <section className="ws-demo-section" ref={demoSection} id="demo-sessions" aria-labelledby="demo-heading">
              <h2 id="demo-heading">Explore the demo</h2>
              <p className="ws-mock-note">Demo uses sample data only. No real accounts or data.</p>
              <div className="ws-demo-buttons">
                {demoRoles.map(role => (
                  <button
                    type="button"
                    className="ws-button ws-button--butter ws-button--wide"
                    key={role}
                    onClick={() => handleDemoLogin(role)}
                    disabled={busy || loading}
                  >
                    Try the demo as {role}
                  </button>
                ))}
              </div>
              {demoError && <p className="ws-form-error" role="alert">{demoError}</p>}
            </section>
          )}
        </div>
      </section>
      <motion.p
        className="ws-auth-footer"
        initial={reducedMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
      >
        Warm Share • Neighbour to neighbour, winter to winter
      </motion.p>
    </main>
  );
}
