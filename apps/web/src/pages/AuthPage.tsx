import type { SelfSignupRole, SupportedLocale } from '@influence-ai/shared';
import { useState, type SubmitEvent } from 'react';
import { FormAlert, errorMessageFromUnknown } from '../components/FormAlert';
import { confirmPasswordReset, requestPasswordReset } from '../lib/api';
import { useAuth } from '../lib/auth';
import type { RouteKey } from '../lib/routes';

type AuthTab = 'login' | 'register' | 'reset';

export function AuthPage({
  locale,
  onNavigate,
}: {
  readonly locale: SupportedLocale;
  readonly onNavigate: (route: RouteKey) => void;
}) {
  const { login, register, authAvailable, user } = useAuth();
  const [tab, setTab] = useState<AuthTab>('login');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register state
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regRole, setRegRole] = useState<SelfSignupRole>('brand_owner');

  // Password reset state
  const [resetEmail, setResetEmail] = useState('');
  const [resetDeliveryMode, setResetDeliveryMode] = useState<
    'email_configured' | 'dev_unconfigured' | null
  >(null);
  const [devResetToken, setDevResetToken] = useState<string | null>(null);
  const [confirmToken, setConfirmToken] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  if (user) {
    return (
      <div className="fade-enter mx-auto max-w-lg space-y-4">
        <div className="surface-card rounded-2xl p-6 text-center">
          <h1 className="text-xl font-bold">Signed in as {user.displayName}</h1>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">
            Role: <strong className="uppercase">{user.role.replace('_', ' ')}</strong>
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                onNavigate(user.role === 'creator' ? 'creators' : 'brands');
              }}
              className="h-10 rounded-xl bg-[var(--ink)] px-4 text-sm font-semibold text-white hover:bg-[var(--accent)]"
            >
              {user.role === 'creator' ? 'Open Creator Dashboard' : 'Open Brand Dashboard'}
            </button>
            <button
              type="button"
              onClick={() => {
                onNavigate('account');
              }}
              className="h-10 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-4 text-sm font-semibold"
            >
              Manage Sessions
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleLogin = async (e: SubmitEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      const signedIn = await login({ email: loginEmail, password: loginPassword });
      setSuccess('Signed in successfully.');
      onNavigate(signedIn.role === 'creator' ? 'creators' : 'brands');
    } catch (err) {
      setError(errorMessageFromUnknown(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: SubmitEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      const created = await register({
        displayName: regName,
        email: regEmail,
        password: regPassword,
        role: regRole,
        locale,
      });
      setSuccess('Account created successfully.');
      onNavigate(created.role === 'creator' ? 'creators' : 'brands');
    } catch (err) {
      setError(errorMessageFromUnknown(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetRequest = async (e: SubmitEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setDevResetToken(null);
    setSubmitting(true);
    try {
      const res = await requestPasswordReset(resetEmail);
      setResetDeliveryMode(res.data.deliveryMode);
      if (res.data.devResetToken) {
        setDevResetToken(res.data.devResetToken);
        setConfirmToken(res.data.devResetToken);
      }
      setSuccess(res.data.message);
    } catch (err) {
      setError(errorMessageFromUnknown(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetConfirm = async (e: SubmitEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      const res = await confirmPasswordReset(confirmToken, confirmPassword);
      setSuccess(res.data.message);
      setDevResetToken(null);
      setConfirmToken('');
      setConfirmPassword('');
      setTab('login');
    } catch (err) {
      setError(errorMessageFromUnknown(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fade-enter mx-auto max-w-lg space-y-5">
      <header className="space-y-1.5 text-center sm:text-left">
        <div className="font-mono-tabular text-xs uppercase tracking-wider text-[var(--accent)]">
          Secure Cookie + CSRF Sessions
        </div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          {tab === 'login'
            ? locale === 'hi-Latn-IN'
              ? 'Account mein login karein'
              : 'Sign in to INFLUENCE AI'
            : tab === 'register'
              ? locale === 'hi-Latn-IN'
                ? 'Naya account banayein'
                : 'Create your account'
              : 'Reset your password'}
        </h1>
        <p className="text-sm text-[var(--ink-secondary)]">
          Passwords are protected with memory-hard scrypt hashing. Sessions stay in PostgreSQL with
          HttpOnly cookies and CSRF protection.
        </p>
      </header>

      {!authAvailable ? (
        <FormAlert
          kind="info"
          message="PostgreSQL database is not configured yet (DATABASE_URL unset). Authentication requires a connected database — see System Health."
        />
      ) : null}

      <div className="grid grid-cols-3 gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-1">
        {(
          [
            ['login', 'Sign In'],
            ['register', 'Register'],
            ['reset', 'Reset'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            id={`tab-auth-${key}`}
            type="button"
            onClick={() => {
              setTab(key);
              setError(null);
              setSuccess(null);
            }}
            className={`h-9 rounded-lg text-xs font-semibold transition-colors sm:text-sm ${
              tab === key
                ? 'bg-[var(--surface)] text-[var(--ink)] shadow-sm'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {error ? <FormAlert kind="error" message={error} /> : null}
      {success ? <FormAlert kind="success" message={success} /> : null}

      {tab === 'login' ? (
        <form
          onSubmit={(e) => void handleLogin(e)}
          className="surface-card space-y-4 rounded-2xl p-6"
        >
          <Field label="Email address" htmlFor="login-email">
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={loginEmail}
              onChange={(e) => {
                setLoginEmail(e.target.value);
              }}
              className="input-base"
              placeholder="founder@brand.in"
            />
          </Field>
          <Field label="Password" htmlFor="login-password">
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={loginPassword}
              onChange={(e) => {
                setLoginPassword(e.target.value);
              }}
              className="input-base"
              placeholder="Minimum 12 characters"
            />
          </Field>
          <button
            id="btn-submit-login"
            type="submit"
            disabled={submitting}
            className="btn-primary w-full"
          >
            {submitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      ) : null}

      {tab === 'register' ? (
        <form
          onSubmit={(e) => void handleRegister(e)}
          className="surface-card space-y-4 rounded-2xl p-6"
        >
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-[var(--ink)]">Account role</span>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ['brand_owner', 'Brand Owner', 'Manage brands & campaigns'],
                  ['creator', 'Creator', 'Manage profile & socials'],
                ] as const
              ).map(([roleValue, title, subtitle]) => (
                <button
                  key={roleValue}
                  id={`btn-role-${roleValue}`}
                  type="button"
                  onClick={() => {
                    setRegRole(roleValue);
                  }}
                  className={`rounded-xl border p-3 text-left transition-colors ${
                    regRole === roleValue
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border)] bg-[var(--canvas)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className="text-sm font-bold text-[var(--ink)]">{title}</div>
                  <div className="text-[11px] text-[var(--ink-secondary)]">{subtitle}</div>
                </button>
              ))}
            </div>
          </div>

          <Field label="Full name" htmlFor="reg-name">
            <input
              id="reg-name"
              type="text"
              required
              minLength={2}
              value={regName}
              onChange={(e) => {
                setRegName(e.target.value);
              }}
              className="input-base"
              placeholder="Aarav Mehta"
            />
          </Field>
          <Field label="Email address" htmlFor="reg-email">
            <input
              id="reg-email"
              type="email"
              required
              autoComplete="email"
              value={regEmail}
              onChange={(e) => {
                setRegEmail(e.target.value);
              }}
              className="input-base"
              placeholder="aarav@example.in"
            />
          </Field>
          <Field
            label="Password"
            htmlFor="reg-password"
            hint="Min 12 chars with uppercase, lowercase, and a number."
          >
            <input
              id="reg-password"
              type="password"
              required
              minLength={12}
              autoComplete="new-password"
              value={regPassword}
              onChange={(e) => {
                setRegPassword(e.target.value);
              }}
              className="input-base"
              placeholder="StrongPass1234"
            />
          </Field>
          <button
            id="btn-submit-register"
            type="submit"
            disabled={submitting}
            className="btn-primary w-full"
          >
            {submitting ? 'Creating account…' : 'Create account'}
          </button>
        </form>
      ) : null}

      {tab === 'reset' ? (
        <div className="space-y-4">
          <form
            onSubmit={(e) => void handleResetRequest(e)}
            className="surface-card space-y-4 rounded-2xl p-6"
          >
            <Field label="Registered email" htmlFor="reset-email">
              <input
                id="reset-email"
                type="email"
                required
                value={resetEmail}
                onChange={(e) => {
                  setResetEmail(e.target.value);
                }}
                className="input-base"
                placeholder="you@example.in"
              />
            </Field>
            <button
              id="btn-request-reset"
              type="submit"
              disabled={submitting}
              className="btn-primary w-full"
            >
              {submitting ? 'Preparing reset…' : 'Request password reset'}
            </button>

            {resetDeliveryMode === 'dev_unconfigured' ? (
              <div className="rounded-xl border border-[#fcd34d] bg-[#fffbeb] p-3 text-xs text-[#92400e]">
                <strong>Email delivery is not configured</strong> in this environment. No email was
                sent.
                {devResetToken ? (
                  <div className="mt-2">
                    <div>Development-only single-use token (never returned in production):</div>
                    <code className="font-mono-tabular mt-1 block break-all rounded bg-white p-2 text-[11px] text-[var(--ink)]">
                      {devResetToken}
                    </code>
                  </div>
                ) : null}
              </div>
            ) : null}
          </form>

          <form
            onSubmit={(e) => void handleResetConfirm(e)}
            className="surface-card space-y-4 rounded-2xl p-6"
          >
            <h2 className="text-sm font-bold text-[var(--ink)]">Confirm reset with token</h2>
            <Field label="Reset token" htmlFor="confirm-token">
              <input
                id="confirm-token"
                type="text"
                required
                value={confirmToken}
                onChange={(e) => {
                  setConfirmToken(e.target.value);
                }}
                className="input-base font-mono-tabular text-xs"
                placeholder="Paste your reset token"
              />
            </Field>
            <Field
              label="New password"
              htmlFor="confirm-password"
              hint="Updates password and revokes all active sessions."
            >
              <input
                id="confirm-password"
                type="password"
                required
                minLength={12}
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                }}
                className="input-base"
              />
            </Field>
            <button
              id="btn-confirm-reset"
              type="submit"
              disabled={submitting}
              className="btn-secondary w-full"
            >
              {submitting ? 'Updating password…' : 'Update password'}
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}

function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  readonly label: string;
  readonly htmlFor: string;
  readonly hint?: string;
  readonly children: React.ReactNode;
}) {
  return (
    <label htmlFor={htmlFor} className="block space-y-1.5">
      <span className="block text-xs font-semibold text-[var(--ink)]">{label}</span>
      {children}
      {hint ? <span className="block text-[11px] text-[var(--ink-tertiary)]">{hint}</span> : null}
    </label>
  );
}
