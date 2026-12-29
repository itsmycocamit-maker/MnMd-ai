import type { SessionSummary } from '@influence-ai/shared';
import { Laptop, LogOut, ShieldCheck, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState, type SubmitEvent } from 'react';
import { FormAlert, errorMessageFromUnknown } from '../components/FormAlert';
import { changePassword, fetchSessions, revokeSessionById } from '../lib/api';
import { useAuth } from '../lib/auth';
import type { RouteKey } from '../lib/routes';

export function AccountPage({ onNavigate }: { readonly onNavigate: (route: RouteKey) => void }) {
  const { user, logout, refreshMe } = useAuth();
  const [sessions, setSessions] = useState<readonly SessionSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const loadSessions = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await fetchSessions();
      setSessions(res.data.items);
      setError(null);
    } catch (err) {
      setError(errorMessageFromUnknown(err));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  if (!user) {
    return (
      <div className="fade-enter surface-card mx-auto max-w-lg rounded-2xl p-6 text-center">
        <h1 className="text-xl font-bold">Account & Sessions</h1>
        <p className="mt-2 text-sm text-[var(--ink-secondary)]">
          Sign in to view your active sessions and manage your password.
        </p>
        <button
          type="button"
          onClick={() => {
            onNavigate('auth');
          }}
          className="btn-primary mt-5"
        >
          Go to Sign In
        </button>
      </div>
    );
  }

  const handleRevoke = async (sessionId: string) => {
    setError(null);
    setSuccess(null);
    try {
      const res = await revokeSessionById(sessionId);
      if (res.data.wasCurrent) {
        await refreshMe();
        onNavigate('auth');
        return;
      }
      setSuccess('Session revoked.');
      await loadSessions();
    } catch (err) {
      setError(errorMessageFromUnknown(err));
    }
  };

  const handlePasswordChange = async (e: SubmitEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSavingPassword(true);
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setSuccess('Password updated and all other sessions were revoked.');
      await loadSessions();
    } catch (err) {
      setError(errorMessageFromUnknown(err));
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="fade-enter space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-[var(--border)] pb-5">
        <div>
          <div className="font-mono-tabular text-xs uppercase tracking-wider text-[var(--ink-tertiary)]">
            Account Security
          </div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{user.displayName}</h1>
          <p className="text-sm text-[var(--ink-secondary)]">
            {user.email} · <span className="uppercase">{user.role.replace('_', ' ')}</span>
          </p>
        </div>
        <button
          id="btn-account-logout"
          type="button"
          onClick={() => {
            void logout().then(() => {
              onNavigate('auth');
            });
          }}
          className="btn-secondary inline-flex items-center gap-2"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>Sign out</span>
        </button>
      </header>

      {error ? <FormAlert kind="error" message={error} /> : null}
      {success ? <FormAlert kind="success" message={success} /> : null}

      <section className="surface-card rounded-2xl p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Laptop className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            <h2 className="text-base font-bold">Active Sessions ({sessions.length})</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              void loadSessions();
            }}
            className="text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink)]"
          >
            Refresh
          </button>
        </div>

        {loading && sessions.length === 0 ? (
          <p className="text-sm text-[var(--ink-tertiary)]">Loading sessions…</p>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {sessions.map((sess) => (
              <div
                key={sess.id}
                className="flex flex-col gap-2 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-sm font-semibold text-[var(--ink)]">
                      {sess.userAgent ?? 'Unknown client'}
                    </span>
                    {sess.isCurrent ? (
                      <span className="rounded-full border border-[#99f6e4] bg-[#ecfdf8] px-2 py-0.5 text-[10px] font-semibold text-[#0f766e]">
                        This device
                      </span>
                    ) : null}
                  </div>
                  <div className="font-mono-tabular mt-1 text-[11px] text-[var(--ink-tertiary)]">
                    Created {new Date(sess.createdAt).toLocaleString()} · Expires{' '}
                    {new Date(sess.expiresAt).toLocaleDateString()}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void handleRevoke(sess.id);
                  }}
                  className="inline-flex h-8 w-fit shrink-0 items-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-3 text-xs font-medium text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{sess.isCurrent ? 'Revoke & Sign out' : 'Revoke'}</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="surface-card rounded-2xl p-5 sm:p-6">
        <div className="mb-4 flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[var(--ok)]" aria-hidden="true" />
          <h2 className="text-base font-bold">Change Password</h2>
        </div>
        <form onSubmit={(e) => void handlePasswordChange(e)} className="grid max-w-md gap-4">
          <label className="block space-y-1">
            <span className="text-xs font-semibold">Current password</span>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => {
                setCurrentPassword(e.target.value);
              }}
              className="input-base"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold">New password</span>
            <input
              type="password"
              required
              minLength={12}
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
              }}
              className="input-base"
              placeholder="Min 12 chars, upper, lower, number"
            />
          </label>
          <button type="submit" disabled={savingPassword} className="btn-primary w-fit">
            {savingPassword ? 'Updating…' : 'Update password'}
          </button>
        </form>
      </section>
    </div>
  );
}
