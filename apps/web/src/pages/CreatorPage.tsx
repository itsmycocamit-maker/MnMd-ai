import {
  SOCIAL_PLATFORMS,
  formatINRFromPaise,
  formatRupeesInput,
  rupeesToPaise,
  type CreatorPrivateProfile,
  type CreatorPublicProfile,
  type SocialPlatform,
  type SupportedLocale,
} from '@influence-ai/shared';
import { Eye, Lock, Trash2, UserCircle2 } from 'lucide-react';
import { useCallback, useEffect, useState, type SubmitEvent } from 'react';
import { FormAlert, errorMessageFromUnknown } from '../components/FormAlert';
import { ProvenanceBadge } from '../components/ProvenanceBadge';
import {
  ApiClientError,
  deleteMySocialAccount,
  fetchCreatorPublicPreview,
  fetchMyCreatorProfile,
  saveMyCreatorProfile,
  saveMySocialAccount,
} from '../lib/api';
import { useAuth } from '../lib/auth';
import { COPY } from '../lib/i18n';
import type { RouteKey } from '../lib/routes';

function parseTags(raw: string): string[] {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);
}

export function CreatorPage({
  locale,
  onNavigate,
}: {
  readonly locale: SupportedLocale;
  readonly onNavigate: (route: RouteKey) => void;
}) {
  const t = COPY[locale];
  const { user, loading: authLoading } = useAuth();
  const [profile, setProfile] = useState<CreatorPrivateProfile | null>(null);
  const [publicPreview, setPublicPreview] = useState<CreatorPublicProfile | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Profile fields
  const [handle, setHandle] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [city, setCity] = useState('');
  const [primaryLanguage, setPrimaryLanguage] = useState('English');
  const [niches, setNiches] = useState('');
  const [categories, setCategories] = useState('');
  const [bio, setBio] = useState('');
  const [audienceSize, setAudienceSize] = useState('');
  const [audienceRegion, setAudienceRegion] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [baseRateRupees, setBaseRateRupees] = useState('');

  // Social account fields
  const [socialPlatform, setSocialPlatform] = useState<SocialPlatform>('instagram');
  const [socialUsername, setSocialUsername] = useState('');
  const [socialFollowers, setSocialFollowers] = useState('');

  const hydrateForm = (p: CreatorPrivateProfile) => {
    setHandle(p.handle);
    setDisplayName(p.displayName);
    setCity(p.city ?? '');
    setPrimaryLanguage(p.primaryLanguage);
    setNiches(p.niches.join(', '));
    setCategories(p.contentCategories.join(', '));
    setBio(p.bio ?? '');
    setAudienceSize(p.audienceSizeSelfReported !== null ? String(p.audienceSizeSelfReported) : '');
    setAudienceRegion(p.audienceRegionSelfReported ?? '');
    setContactEmail(p.contactEmail ?? '');
    setContactPhone(p.contactPhone ?? '');
    setBaseRateRupees(formatRupeesInput(p.baseRatePaise));
  };

  const loadProfile = useCallback(async () => {
    if (!user || (user.role !== 'creator' && user.role !== 'admin')) return;
    setLoading(true);
    try {
      const res = await fetchMyCreatorProfile();
      setProfile(res.data);
      hydrateForm(res.data);
      setError(null);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 404) {
        setProfile(null);
        setDisplayName(user.displayName);
        setContactEmail(user.email);
      } else {
        setError(errorMessageFromUnknown(err));
      }
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  if (authLoading) {
    return <p className="text-sm text-[var(--ink-tertiary)]">Checking session…</p>;
  }

  if (!user) {
    return (
      <div className="fade-enter surface-card mx-auto max-w-xl rounded-2xl p-6 text-center">
        <UserCircle2 className="mx-auto h-8 w-8 text-[var(--accent)]" aria-hidden="true" />
        <h1 className="mt-3 text-2xl font-bold">Creator Platform</h1>
        <p className="mt-2 text-sm text-[var(--ink-secondary)]">
          Sign in or register as a Creator to build your profile, add self-reported social channels,
          and control what brands see publicly versus privately.
        </p>
        <button
          type="button"
          onClick={() => {
            onNavigate('auth');
          }}
          className="btn-primary mt-5"
        >
          {t.signIn} / {t.createAccount}
        </button>
      </div>
    );
  }

  if (user.role !== 'creator' && user.role !== 'admin') {
    return (
      <div className="fade-enter surface-card mx-auto max-w-xl rounded-2xl p-6">
        <h1 className="text-xl font-bold">Creator Platform</h1>
        <p className="mt-2 text-sm text-[var(--ink-secondary)]">
          Your account role (<strong>{user.role.replace('_', ' ')}</strong>) is scoped to the Brand
          Platform. Creator private profiles and earnings are isolated per creator owner.
        </p>
        <button
          type="button"
          onClick={() => {
            onNavigate('brands');
          }}
          className="btn-primary mt-4"
        >
          Open Brand Dashboard
        </button>
      </div>
    );
  }

  const handleSaveProfile = async (e: SubmitEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const parsedNiches = parseTags(niches);
    if (parsedNiches.length === 0) {
      setError('Please enter at least one niche (e.g. skincare, tech).');
      return;
    }

    const parsedAudience = audienceSize.trim() ? Number(audienceSize) : null;
    if (parsedAudience !== null && (!Number.isInteger(parsedAudience) || parsedAudience < 0)) {
      setError('Self-reported audience size must be a whole non-negative number.');
      return;
    }

    let baseRatePaise: number | null = null;
    if (baseRateRupees.trim()) {
      const r = Number(baseRateRupees);
      if (!Number.isFinite(r) || r < 0) {
        setError('Base rate must be a valid non-negative INR amount.');
        return;
      }
      baseRatePaise = rupeesToPaise(r);
    }

    try {
      const res = await saveMyCreatorProfile({
        handle: handle.trim(),
        displayName: displayName.trim(),
        niches: parsedNiches,
        contentCategories: parseTags(categories),
        primaryLanguage: primaryLanguage.trim() || 'English',
        city: city.trim() || undefined,
        bio: bio.trim() || undefined,
        audienceSizeSelfReported: parsedAudience,
        audienceRegionSelfReported: audienceRegion.trim() || undefined,
        contactEmail: contactEmail.trim() || undefined,
        contactPhone: contactPhone.trim() || undefined,
        baseRatePaise,
      });
      setProfile(res.data);
      hydrateForm(res.data);
      setPublicPreview(null);
      setSuccess('Creator profile saved (labelled Self-reported).');
    } catch (err) {
      setError(errorMessageFromUnknown(err));
    }
  };

  const handleSaveSocial = async (e: SubmitEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    const parsedFollowers = socialFollowers.trim() ? Number(socialFollowers) : null;
    if (parsedFollowers !== null && (!Number.isInteger(parsedFollowers) || parsedFollowers < 0)) {
      setError('Follower count must be a whole non-negative number.');
      return;
    }
    try {
      await saveMySocialAccount({
        platform: socialPlatform,
        username: socialUsername.trim(),
        followerCountSelfReported: parsedFollowers,
      });
      setSocialUsername('');
      setSocialFollowers('');
      await loadProfile();
      setPublicPreview(null);
      setSuccess('Social account saved as Self-reported (not OAuth verified).');
    } catch (err) {
      setError(errorMessageFromUnknown(err));
    }
  };

  const handleRemoveSocial = async (accountId: string) => {
    setError(null);
    setSuccess(null);
    try {
      await deleteMySocialAccount(accountId);
      await loadProfile();
      setPublicPreview(null);
      setSuccess('Social account removed.');
    } catch (err) {
      setError(errorMessageFromUnknown(err));
    }
  };

  const handleLoadPreview = async () => {
    if (!profile) return;
    setError(null);
    try {
      const res = await fetchCreatorPublicPreview(profile.id);
      setPublicPreview(res.data);
    } catch (err) {
      setError(errorMessageFromUnknown(err));
    }
  };

  return (
    <div className="fade-enter space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-[var(--border)] pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs text-[var(--ink-tertiary)]">
            <span className="font-mono-tabular uppercase tracking-wider">Module B</span>
            <span>·</span>
            <ProvenanceBadge level="self_reported" />
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
            {profile ? profile.displayName : t.creatorOnboardingTitle}
          </h1>
          <p className="text-sm text-[var(--ink-secondary)]">
            All creator-entered audience stats are explicitly marked Self-reported. OAuth
            verification is not yet connected.
          </p>
        </div>
        {profile ? (
          <button
            id="btn-public-preview"
            type="button"
            onClick={() => {
              void handleLoadPreview();
            }}
            className="btn-secondary"
          >
            <Eye className="h-4 w-4" aria-hidden="true" />
            <span>Preview public view</span>
          </button>
        ) : null}
      </header>

      {error ? <FormAlert kind="error" message={error} /> : null}
      {success ? <FormAlert kind="success" message={success} /> : null}
      {loading ? (
        <p className="text-sm text-[var(--ink-tertiary)]">Loading creator profile…</p>
      ) : null}

      <form
        onSubmit={(e) => void handleSaveProfile(e)}
        className="surface-card grid gap-4 rounded-2xl p-5 sm:grid-cols-2 sm:p-6"
      >
        <h2 className="text-base font-bold sm:col-span-2">Creator Profile Details</h2>
        <label className="block space-y-1">
          <span className="text-xs font-semibold">Public handle *</span>
          <input
            id="creator-handle"
            required
            value={handle}
            onChange={(e) => {
              setHandle(e.target.value);
            }}
            className="input-base font-mono-tabular"
            placeholder="priya.creates"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-xs font-semibold">Display name *</span>
          <input
            id="creator-name"
            required
            value={displayName}
            onChange={(e) => {
              setDisplayName(e.target.value);
            }}
            className="input-base"
            placeholder="Priya Sharma"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-xs font-semibold">Location / city</span>
          <input
            id="creator-city"
            value={city}
            onChange={(e) => {
              setCity(e.target.value);
            }}
            className="input-base"
            placeholder="Bengaluru"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-xs font-semibold">Primary language *</span>
          <input
            id="creator-language"
            required
            value={primaryLanguage}
            onChange={(e) => {
              setPrimaryLanguage(e.target.value);
            }}
            className="input-base"
            placeholder="English / Hindi / Hinglish"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-xs font-semibold">Niches * (comma-separated)</span>
          <input
            id="creator-niches"
            required
            value={niches}
            onChange={(e) => {
              setNiches(e.target.value);
            }}
            className="input-base"
            placeholder="skincare, lifestyle"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-xs font-semibold">Content categories (comma-separated)</span>
          <input
            id="creator-categories"
            value={categories}
            onChange={(e) => {
              setCategories(e.target.value);
            }}
            className="input-base"
            placeholder="reels, tutorials, unboxings"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-xs font-semibold">Audience size (self-reported)</span>
          <input
            id="creator-audience-size"
            type="number"
            min={0}
            value={audienceSize}
            onChange={(e) => {
              setAudienceSize(e.target.value);
            }}
            className="input-base font-mono-tabular"
            placeholder="Leave blank if unknown"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-xs font-semibold">Audience region (self-reported)</span>
          <input
            id="creator-audience-region"
            value={audienceRegion}
            onChange={(e) => {
              setAudienceRegion(e.target.value);
            }}
            className="input-base"
            placeholder="Maharashtra & Delhi NCR"
          />
        </label>
        <label className="block space-y-1 sm:col-span-2">
          <span className="text-xs font-semibold">Biography</span>
          <textarea
            id="creator-bio"
            rows={2}
            value={bio}
            onChange={(e) => {
              setBio(e.target.value);
            }}
            className="input-base"
          />
        </label>

        <div className="mt-2 flex items-center gap-2 border-t border-[var(--border)] pt-4 sm:col-span-2">
          <Lock className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
            Private Owner-Only Fields (Hidden from Public View)
          </span>
        </div>

        <label className="block space-y-1">
          <span className="text-xs font-semibold">Private contact email</span>
          <input
            id="creator-contact-email"
            type="email"
            value={contactEmail}
            onChange={(e) => {
              setContactEmail(e.target.value);
            }}
            className="input-base"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-xs font-semibold">Private contact phone</span>
          <input
            id="creator-contact-phone"
            value={contactPhone}
            onChange={(e) => {
              setContactPhone(e.target.value);
            }}
            className="input-base"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-xs font-semibold">Base rate (₹ INR, private)</span>
          <input
            id="creator-base-rate"
            type="number"
            min={0}
            step="0.01"
            value={baseRateRupees}
            onChange={(e) => {
              setBaseRateRupees(e.target.value);
            }}
            className="input-base font-mono-tabular"
          />
        </label>

        {profile ? (
          <div className="rounded-xl border border-[var(--border)] bg-[var(--canvas)] p-3 text-xs">
            <div className="text-[var(--ink-tertiary)]">Verified Earnings (INR)</div>
            <div className="font-mono-tabular mt-0.5 text-base font-bold">
              {formatINRFromPaise(profile.totalVerifiedEarningsPaise)}
            </div>
          </div>
        ) : null}

        <div className="sm:col-span-2">
          <button id="btn-save-creator" type="submit" className="btn-primary">
            {profile ? 'Update creator profile' : 'Create creator profile'}
          </button>
        </div>
      </form>

      {profile ? (
        <section className="surface-card space-y-4 rounded-2xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold">Social Accounts (Self-reported)</h2>
              <p className="text-xs text-[var(--ink-secondary)]">
                Authorised OAuth verification is planned for Phase 2 — accounts added here are
                honestly shown as <strong>Unverified / Self-reported</strong>.
              </p>
            </div>
            <ProvenanceBadge level="self_reported" />
          </div>

          {profile.socialAccounts.length > 0 ? (
            <div className="divide-y divide-[var(--border)]">
              {profile.socialAccounts.map((acc) => (
                <div
                  key={acc.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                >
                  <div>
                    <span className="font-semibold capitalize">{acc.platform}</span>{' '}
                    <span className="font-mono-tabular text-xs text-[var(--ink-secondary)]">
                      @{acc.username}
                    </span>
                    <div className="text-xs text-[var(--ink-tertiary)]">
                      {acc.followerCount !== null
                        ? `${acc.followerCount.toLocaleString('en-IN')} followers (self-reported)`
                        : 'Follower count not entered'}{' '}
                      · {acc.isAuthorizedOAuth ? 'OAuth connected' : 'Not OAuth verified'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      void handleRemoveSocial(acc.id);
                    }}
                    className="rounded p-1.5 text-[var(--ink-tertiary)] hover:text-[var(--danger)]"
                    aria-label={`Remove ${acc.platform}`}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          ) : null}

          <form
            onSubmit={(e) => void handleSaveSocial(e)}
            className="grid gap-3 border-t border-[var(--border)] pt-4 sm:grid-cols-4"
          >
            <select
              value={socialPlatform}
              onChange={(e) => {
                setSocialPlatform(e.target.value as SocialPlatform);
              }}
              className="input-base"
              aria-label="Social platform"
            >
              {SOCIAL_PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <input
              id="social-username"
              required
              value={socialUsername}
              onChange={(e) => {
                setSocialUsername(e.target.value);
              }}
              className="input-base"
              placeholder="@username"
            />
            <input
              id="social-followers"
              type="number"
              min={0}
              value={socialFollowers}
              onChange={(e) => {
                setSocialFollowers(e.target.value);
              }}
              className="input-base font-mono-tabular"
              placeholder="Followers (optional)"
            />
            <button id="btn-save-social" type="submit" className="btn-secondary">
              Add / Update
            </button>
          </form>
        </section>
      ) : null}

      {publicPreview ? (
        <section className="surface-card space-y-3 rounded-2xl border-[var(--ok)] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold">Public Profile Preview (What Brands See)</h2>
            <span className="rounded-full border border-[#99f6e4] bg-[#ecfdf8] px-2.5 py-0.5 text-[11px] font-semibold text-[#0f766e]">
              Private fields stripped
            </span>
          </div>
          <p className="text-xs text-[var(--ink-secondary)]">
            Fetched live from{' '}
            <code className="font-mono-tabular">
              /api/v1/creators/{publicPreview.id}?view=public
            </code>
            . Private email, phone, base rate, and earnings are omitted.
          </p>
          <div className="rounded-xl bg-[var(--canvas)] p-4 text-sm">
            <div className="font-bold">
              {publicPreview.displayName} (@{publicPreview.handle})
            </div>
            <div className="mt-1 text-xs text-[var(--ink-secondary)]">
              {publicPreview.city ?? 'India'} · {publicPreview.primaryLanguage} · Niches:{' '}
              {publicPreview.niches.join(', ')}
            </div>
            {publicPreview.bio ? <p className="mt-2">{publicPreview.bio}</p> : null}
          </div>
        </section>
      ) : null}
    </div>
  );
}
