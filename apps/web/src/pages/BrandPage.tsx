import {
  SOCIAL_PLATFORMS,
  formatINRFromPaise,
  formatRupeesInput,
  rupeesToPaise,
  type BrandMemberSummary,
  type BrandProfile,
  type CampaignStatus,
  type CampaignSummary,
  type SocialPlatform,
  type SupportedLocale,
} from '@influence-ai/shared';
import { Archive, Building2, Edit3, Plus, Trash2, Users } from 'lucide-react';
import { useCallback, useEffect, useState, type SubmitEvent } from 'react';
import { FormAlert, errorMessageFromUnknown } from '../components/FormAlert';
import { ProvenanceBadge } from '../components/ProvenanceBadge';
import {
  addBrandMember,
  archiveCampaign,
  createBrand,
  createCampaign,
  fetchBrandMembers,
  fetchBrands,
  fetchCampaigns,
  removeBrandMember,
  updateBrand,
  updateCampaign,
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

export function BrandPage({
  locale,
  onNavigate,
}: {
  readonly locale: SupportedLocale;
  readonly onNavigate: (route: RouteKey) => void;
}) {
  const t = COPY[locale];
  const { user, loading: authLoading, refreshMe } = useAuth();
  const [brands, setBrands] = useState<readonly BrandProfile[]>([]);
  const [selectedBrandId, setSelectedBrandId] = useState<string | null>(null);
  const [campaigns, setCampaigns] = useState<readonly CampaignSummary[]>([]);
  const [members, setMembers] = useState<readonly BrandMemberSummary[]>([]);
  const [includeArchived, setIncludeArchived] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showOnboarding, setShowOnboarding] = useState(false);
  const [editingBrand, setEditingBrand] = useState(false);
  const [showCampaignForm, setShowCampaignForm] = useState(false);
  const [editingCampaign, setEditingCampaign] = useState<CampaignSummary | null>(null);
  const [viewingCampaign, setViewingCampaign] = useState<CampaignSummary | null>(null);

  // Brand form state
  const [brandName, setBrandName] = useState('');
  const [brandCategory, setBrandCategory] = useState('');
  const [brandWebsite, setBrandWebsite] = useState('');
  const [brandDescription, setBrandDescription] = useState('');
  const [brandLocation, setBrandLocation] = useState('');
  const [brandEmail, setBrandEmail] = useState('');
  const [brandPhone, setBrandPhone] = useState('');

  // Team invite state
  const [memberEmail, setMemberEmail] = useState('');

  // Campaign form state
  const [campTitle, setCampTitle] = useState('');
  const [campDescription, setCampDescription] = useState('');
  const [campObjective, setCampObjective] = useState('');
  const [campAudience, setCampAudience] = useState('');
  const [campNiches, setCampNiches] = useState('');
  const [campBudgetRupees, setCampBudgetRupees] = useState('50000');
  const [campPlatforms, setCampPlatforms] = useState<SocialPlatform[]>(['instagram']);
  const [campStartDate, setCampStartDate] = useState('');
  const [campEndDate, setCampEndDate] = useState('');
  const [campStatus, setCampStatus] = useState<CampaignStatus>('draft');

  const activeBrand = brands.find((b) => b.id === selectedBrandId) ?? brands[0] ?? null;

  const canWriteBrand = user?.role === 'brand_owner' || user?.role === 'admin';
  const canAccessBrands =
    user?.role === 'brand_owner' || user?.role === 'brand_member' || user?.role === 'admin';

  const loadBrands = useCallback(async () => {
    if (!user || !canAccessBrands) return;
    setLoading(true);
    try {
      const res = await fetchBrands();
      setBrands(res.data.items);
      if (res.data.items.length > 0 && !selectedBrandId) {
        setSelectedBrandId(res.data.items[0]?.id ?? null);
      }
      setError(null);
    } catch (err) {
      setError(errorMessageFromUnknown(err));
    } finally {
      setLoading(false);
    }
  }, [user, canAccessBrands, selectedBrandId]);

  const loadBrandDetails = useCallback(
    async (brandId: string) => {
      try {
        const [campRes, memRes] = await Promise.all([
          fetchCampaigns(brandId, { includeArchived }),
          fetchBrandMembers(brandId),
        ]);
        setCampaigns(campRes.data.items);
        setMembers(memRes.data.items);
      } catch (err) {
        setError(errorMessageFromUnknown(err));
      }
    },
    [includeArchived],
  );

  useEffect(() => {
    void loadBrands();
  }, [loadBrands]);

  useEffect(() => {
    if (activeBrand) {
      void loadBrandDetails(activeBrand.id);
    } else {
      setCampaigns([]);
      setMembers([]);
    }
  }, [activeBrand, loadBrandDetails]);

  if (authLoading) {
    return <p className="text-sm text-[var(--ink-tertiary)]">Checking session…</p>;
  }

  if (!user) {
    return (
      <div className="fade-enter surface-card mx-auto max-w-xl rounded-2xl p-6 text-center">
        <Building2 className="mx-auto h-8 w-8 text-[var(--accent)]" aria-hidden="true" />
        <h1 className="mt-3 text-2xl font-bold">Brand Platform</h1>
        <p className="mt-2 text-sm text-[var(--ink-secondary)]">
          Sign in or register as a Brand Owner to create your private workspace, invite teammates,
          and manage INR influencer campaigns.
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

  if (!canAccessBrands) {
    return (
      <div className="fade-enter surface-card mx-auto max-w-xl rounded-2xl p-6">
        <h1 className="text-xl font-bold">Brand Platform</h1>
        <p className="mt-2 text-sm text-[var(--ink-secondary)]">
          Your account role (<strong>{user.role}</strong>) is scoped to the Creator Platform. Switch
          to your Creator Dashboard to manage your profile and self-reported social channels.
        </p>
        <button
          type="button"
          onClick={() => {
            onNavigate('creators');
          }}
          className="btn-primary mt-4"
        >
          Open Creator Dashboard
        </button>
      </div>
    );
  }

  const populateBrandForm = (brand?: BrandProfile) => {
    setBrandName(brand?.name ?? '');
    setBrandCategory(brand?.category ?? '');
    setBrandWebsite(brand?.websiteUrl ?? '');
    setBrandDescription(brand?.description ?? '');
    setBrandLocation(brand?.location ?? '');
    setBrandEmail(brand?.contactEmail ?? '');
    setBrandPhone(brand?.contactPhone ?? '');
  };

  const resetCampaignForm = () => {
    setEditingCampaign(null);
    setCampTitle('');
    setCampDescription('');
    setCampObjective('');
    setCampAudience('');
    setCampNiches('');
    setCampBudgetRupees('50000');
    setCampPlatforms(['instagram']);
    setCampStartDate('');
    setCampEndDate('');
    setCampStatus('draft');
  };

  const startEditCampaign = (c: CampaignSummary) => {
    setEditingCampaign(c);
    setCampTitle(c.title);
    setCampDescription(c.description ?? '');
    setCampObjective(c.objective);
    setCampAudience(c.targetAudience ?? '');
    setCampNiches(c.creatorNiches.join(', '));
    setCampBudgetRupees(formatRupeesInput(c.budgetPaise));
    setCampPlatforms([...c.targetPlatforms]);
    setCampStartDate(c.startDate ?? '');
    setCampEndDate(c.endDate ?? '');
    setCampStatus(c.status);
    setShowCampaignForm(true);
    setViewingCampaign(null);
  };

  const handleSaveBrand = async (e: SubmitEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    try {
      if (editingBrand && activeBrand) {
        const res = await updateBrand(activeBrand.id, {
          name: brandName,
          category: brandCategory,
          websiteUrl: brandWebsite || null,
          description: brandDescription || null,
          location: brandLocation || null,
          contactEmail: brandEmail || null,
          contactPhone: brandPhone || null,
        });
        setBrands((prev) => prev.map((b) => (b.id === res.data.id ? res.data : b)));
        setEditingBrand(false);
        setSuccess('Brand profile updated.');
      } else {
        const res = await createBrand({
          name: brandName,
          category: brandCategory,
          websiteUrl: brandWebsite || undefined,
          description: brandDescription || undefined,
          location: brandLocation || undefined,
          contactEmail: brandEmail || undefined,
          contactPhone: brandPhone || undefined,
          countryCode: 'IN',
          defaultCurrency: 'INR',
        });
        setBrands((prev) => [res.data, ...prev]);
        setSelectedBrandId(res.data.id);
        setShowOnboarding(false);
        await refreshMe();
        setSuccess('Brand workspace created.');
      }
    } catch (err) {
      setError(errorMessageFromUnknown(err));
    }
  };

  const handleAddMember = async (e: SubmitEvent) => {
    e.preventDefault();
    if (!activeBrand) return;
    setError(null);
    setSuccess(null);
    try {
      await addBrandMember(activeBrand.id, memberEmail);
      setMemberEmail('');
      await loadBrandDetails(activeBrand.id);
      setSuccess('Team member added.');
    } catch (err) {
      setError(errorMessageFromUnknown(err));
    }
  };

  const handleRemoveMember = async (targetUserId: string) => {
    if (!activeBrand) return;
    setError(null);
    setSuccess(null);
    try {
      await removeBrandMember(activeBrand.id, targetUserId);
      await loadBrandDetails(activeBrand.id);
      setSuccess('Team member removed.');
    } catch (err) {
      setError(errorMessageFromUnknown(err));
    }
  };

  const togglePlatform = (platform: SocialPlatform) => {
    setCampPlatforms((prev) =>
      prev.includes(platform)
        ? prev.length > 1
          ? prev.filter((p) => p !== platform)
          : prev
        : [...prev, platform],
    );
  };

  const handleSaveCampaign = async (e: SubmitEvent) => {
    e.preventDefault();
    if (!activeBrand) return;
    setError(null);
    setSuccess(null);

    const parsedRupees = Number(campBudgetRupees);
    if (!Number.isFinite(parsedRupees) || parsedRupees < 0) {
      setError('Please enter a valid non-negative INR budget.');
      return;
    }

    let budgetPaise: number;
    try {
      budgetPaise = rupeesToPaise(parsedRupees);
    } catch {
      setError('Budget amount is outside the supported range.');
      return;
    }

    try {
      if (editingCampaign) {
        await updateCampaign(activeBrand.id, editingCampaign.id, {
          title: campTitle,
          description: campDescription || null,
          objective: campObjective,
          targetAudience: campAudience || null,
          creatorNiches: parseTags(campNiches),
          budgetPaise,
          targetPlatforms: campPlatforms,
          startDate: campStartDate || null,
          endDate: campEndDate || null,
          status: campStatus,
        });
        setSuccess('Campaign updated.');
      } else {
        await createCampaign(activeBrand.id, {
          title: campTitle,
          description: campDescription || undefined,
          objective: campObjective,
          targetAudience: campAudience || undefined,
          creatorNiches: parseTags(campNiches),
          budgetPaise,
          currency: 'INR',
          targetPlatforms: campPlatforms,
          targetStates: [],
          startDate: campStartDate || undefined,
          endDate: campEndDate || undefined,
          requiresHumanApproval: false,
        });
        setSuccess('Campaign created in PostgreSQL.');
      }
      resetCampaignForm();
      setShowCampaignForm(false);
      await loadBrandDetails(activeBrand.id);
    } catch (err) {
      setError(errorMessageFromUnknown(err));
    }
  };

  const handleArchiveCampaign = async (campaignId: string) => {
    if (!activeBrand) return;
    setError(null);
    setSuccess(null);
    try {
      await archiveCampaign(activeBrand.id, campaignId);
      setViewingCampaign(null);
      await loadBrandDetails(activeBrand.id);
      setSuccess('Campaign archived.');
    } catch (err) {
      setError(errorMessageFromUnknown(err));
    }
  };

  const needOnboarding = brands.length === 0 || showOnboarding || editingBrand;
  const totalBudgetPaise = campaigns
    .filter((c) => c.status !== 'archived')
    .reduce((sum, c) => sum + c.budgetPaise, 0);

  return (
    <div className="fade-enter space-y-6">
      <header className="flex flex-col gap-3 border-b border-[var(--border)] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs text-[var(--ink-tertiary)]">
            <span className="font-mono-tabular uppercase tracking-wider">Module A</span>
            <span>·</span>
            <ProvenanceBadge level="self_reported" />
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
            {brands.length === 0 ? t.brandOnboardingTitle : (activeBrand?.name ?? 'Brand Platform')}
          </h1>
          {activeBrand && !needOnboarding ? (
            <p className="text-sm text-[var(--ink-secondary)]">
              {activeBrand.category}
              {activeBrand.location ? ` · ${activeBrand.location}` : ''}
            </p>
          ) : null}
        </div>

        {brands.length > 0 && !needOnboarding ? (
          <div className="flex flex-wrap gap-2">
            {brands.length > 1 ? (
              <select
                value={activeBrand?.id ?? ''}
                onChange={(e) => {
                  setSelectedBrandId(e.target.value);
                }}
                className="input-base w-auto py-1"
                aria-label="Select brand workspace"
              >
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            ) : null}
            {canWriteBrand ? (
              <>
                <button
                  id="btn-open-copilot"
                  type="button"
                  onClick={() => {
                    onNavigate('agents');
                  }}
                  className="btn-primary"
                >
                  <span>AI Copilot</span>
                </button>
                <button
                  id="btn-edit-brand"
                  type="button"
                  onClick={() => {
                    populateBrandForm(activeBrand ?? undefined);
                    setEditingBrand(true);
                  }}
                  className="btn-secondary"
                >
                  <Edit3 className="h-4 w-4" aria-hidden="true" />
                  <span>Edit profile</span>
                </button>
                <button
                  id="btn-new-brand"
                  type="button"
                  onClick={() => {
                    populateBrandForm();
                    setShowOnboarding(true);
                  }}
                  className="btn-secondary"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>New brand</span>
                </button>
              </>
            ) : null}
          </div>
        ) : null}
      </header>

      {error ? <FormAlert kind="error" message={error} /> : null}
      {success ? <FormAlert kind="success" message={success} /> : null}

      {loading && brands.length === 0 ? (
        <p className="text-sm text-[var(--ink-tertiary)]">Loading brand workspace…</p>
      ) : null}

      {needOnboarding && canWriteBrand ? (
        <form
          onSubmit={(e) => void handleSaveBrand(e)}
          className="surface-card grid gap-4 rounded-2xl p-6 sm:grid-cols-2"
        >
          <div className="sm:col-span-2">
            <h2 className="text-base font-bold">
              {editingBrand ? 'Edit brand profile' : 'Create your first brand profile'}
            </h2>
            <p className="text-xs text-[var(--ink-secondary)]">
              All brand information is private to you and your invited brand members.
            </p>
          </div>
          <label className="block space-y-1">
            <span className="text-xs font-semibold">Business name *</span>
            <input
              id="brand-name"
              required
              minLength={2}
              value={brandName}
              onChange={(e) => {
                setBrandName(e.target.value);
              }}
              className="input-base"
              placeholder="Desi Glow Skincare"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold">Industry / category *</span>
            <input
              id="brand-category"
              required
              minLength={2}
              value={brandCategory}
              onChange={(e) => {
                setBrandCategory(e.target.value);
              }}
              className="input-base"
              placeholder="Beauty & Personal Care"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold">Website</span>
            <input
              id="brand-website"
              type="url"
              value={brandWebsite}
              onChange={(e) => {
                setBrandWebsite(e.target.value);
              }}
              className="input-base"
              placeholder="https://example.in"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold">Location</span>
            <input
              id="brand-location"
              value={brandLocation}
              onChange={(e) => {
                setBrandLocation(e.target.value);
              }}
              className="input-base"
              placeholder="Mumbai, Maharashtra"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold">Contact email (private)</span>
            <input
              id="brand-email"
              type="email"
              value={brandEmail}
              onChange={(e) => {
                setBrandEmail(e.target.value);
              }}
              className="input-base"
              placeholder="partnerships@example.in"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold">Contact phone (private)</span>
            <input
              id="brand-phone"
              value={brandPhone}
              onChange={(e) => {
                setBrandPhone(e.target.value);
              }}
              className="input-base"
              placeholder="+91 98765 43210"
            />
          </label>
          <label className="block space-y-1 sm:col-span-2">
            <span className="text-xs font-semibold">Business description</span>
            <textarea
              id="brand-description"
              rows={3}
              value={brandDescription}
              onChange={(e) => {
                setBrandDescription(e.target.value);
              }}
              className="input-base"
              placeholder="What products do you sell and who is your target customer?"
            />
          </label>
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <button id="btn-save-brand" type="submit" className="btn-primary">
              {editingBrand ? 'Save changes' : 'Create brand workspace'}
            </button>
            {brands.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setEditingBrand(false);
                  setShowOnboarding(false);
                }}
                className="btn-secondary"
              >
                Cancel
              </button>
            ) : null}
          </div>
        </form>
      ) : null}

      {activeBrand && !needOnboarding ? (
        <>
          <section className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Visible Campaigns" value={String(campaigns.length)} />
            <StatCard label="Planned Budget (INR)" value={formatINRFromPaise(totalBudgetPaise)} />
            <StatCard label="Team Members" value={String(members.length)} />
          </section>

          <section className="surface-card space-y-4 rounded-2xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">Campaigns</h2>
                <p className="text-xs text-[var(--ink-secondary)]">
                  Budgets stored in integer paise. No live payments or external publishing yet.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-2 text-xs text-[var(--ink-secondary)]">
                  <input
                    type="checkbox"
                    checked={includeArchived}
                    onChange={(e) => {
                      setIncludeArchived(e.target.checked);
                    }}
                  />
                  Show archived
                </label>
                <button
                  id="btn-new-campaign"
                  type="button"
                  onClick={() => {
                    resetCampaignForm();
                    setShowCampaignForm((prev) => !prev);
                  }}
                  className="btn-primary"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>New campaign</span>
                </button>
              </div>
            </div>

            {showCampaignForm ? (
              <form
                onSubmit={(e) => void handleSaveCampaign(e)}
                className="grid gap-4 rounded-xl border border-[var(--border-strong)] bg-[var(--canvas)] p-4 sm:grid-cols-2"
              >
                <h3 className="text-sm font-bold sm:col-span-2">
                  {editingCampaign ? 'Edit campaign' : 'Create new campaign'}
                </h3>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">Campaign title *</span>
                  <input
                    id="campaign-title"
                    required
                    minLength={3}
                    value={campTitle}
                    onChange={(e) => {
                      setCampTitle(e.target.value);
                    }}
                    className="input-base"
                    placeholder="Diwali Festive Launch 2026"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">Budget (₹ INR) *</span>
                  <input
                    id="campaign-budget"
                    type="number"
                    min={0}
                    step="0.01"
                    required
                    value={campBudgetRupees}
                    onChange={(e) => {
                      setCampBudgetRupees(e.target.value);
                    }}
                    className="input-base font-mono-tabular"
                  />
                </label>
                <label className="block space-y-1 sm:col-span-2">
                  <span className="text-xs font-semibold">Marketing objective *</span>
                  <input
                    id="campaign-objective"
                    required
                    minLength={5}
                    value={campObjective}
                    onChange={(e) => {
                      setCampObjective(e.target.value);
                    }}
                    className="input-base"
                    placeholder="Drive awareness and D2C orders across metro cities"
                  />
                </label>
                <label className="block space-y-1 sm:col-span-2">
                  <span className="text-xs font-semibold">Description</span>
                  <textarea
                    id="campaign-description"
                    rows={2}
                    value={campDescription}
                    onChange={(e) => {
                      setCampDescription(e.target.value);
                    }}
                    className="input-base"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">Target audience</span>
                  <input
                    id="campaign-audience"
                    value={campAudience}
                    onChange={(e) => {
                      setCampAudience(e.target.value);
                    }}
                    className="input-base"
                    placeholder="Women 20-34 in Tier-1/Tier-2 India"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">Creator niches (comma-separated)</span>
                  <input
                    id="campaign-niches"
                    value={campNiches}
                    onChange={(e) => {
                      setCampNiches(e.target.value);
                    }}
                    className="input-base"
                    placeholder="skincare, beauty, lifestyle"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">Start date</span>
                  <input
                    id="campaign-start"
                    type="date"
                    value={campStartDate}
                    onChange={(e) => {
                      setCampStartDate(e.target.value);
                    }}
                    className="input-base font-mono-tabular"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">End date</span>
                  <input
                    id="campaign-end"
                    type="date"
                    value={campEndDate}
                    onChange={(e) => {
                      setCampEndDate(e.target.value);
                    }}
                    className="input-base font-mono-tabular"
                  />
                </label>
                <div className="space-y-1.5 sm:col-span-2">
                  <span className="text-xs font-semibold">Platforms *</span>
                  <div className="flex flex-wrap gap-2">
                    {SOCIAL_PLATFORMS.map((platform) => {
                      const active = campPlatforms.includes(platform);
                      return (
                        <button
                          key={platform}
                          type="button"
                          onClick={() => {
                            togglePlatform(platform);
                          }}
                          className={`rounded-lg border px-3 py-1.5 text-xs font-medium capitalize ${
                            active
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                              : 'border-[var(--border-strong)] bg-[var(--surface)] text-[var(--ink-secondary)]'
                          }`}
                        >
                          {platform}
                        </button>
                      );
                    })}
                  </div>
                </div>
                {editingCampaign ? (
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold">Status</span>
                    <select
                      value={campStatus}
                      onChange={(e) => {
                        setCampStatus(e.target.value as CampaignStatus);
                      }}
                      className="input-base"
                    >
                      <option value="draft">Draft</option>
                      <option value="pending_approval">Pending approval</option>
                      <option value="active">Active</option>
                      <option value="paused">Paused</option>
                      <option value="completed">Completed</option>
                      <option value="archived">Archived</option>
                    </select>
                  </label>
                ) : null}
                <div className="flex flex-wrap gap-2 sm:col-span-2">
                  <button id="btn-save-campaign" type="submit" className="btn-primary">
                    {editingCampaign ? 'Save campaign' : 'Create campaign'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      resetCampaignForm();
                      setShowCampaignForm(false);
                    }}
                    className="btn-secondary"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : null}

            {campaigns.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[var(--border-strong)] p-6 text-center text-sm text-[var(--ink-secondary)]">
                No campaigns yet. Click <strong>New campaign</strong> to plan your first INR
                campaign.
              </p>
            ) : (
              <div className="divide-y divide-[var(--border)]">
                {campaigns.map((camp) => (
                  <div
                    key={camp.id}
                    className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setViewingCampaign(camp);
                      }}
                      className="min-w-0 text-left"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-[var(--ink)]">{camp.title}</span>
                        <span className="rounded-full border border-[var(--border-strong)] bg-[var(--canvas)] px-2 py-0.5 text-[10px] font-semibold uppercase text-[var(--ink-secondary)]">
                          {camp.status.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="mt-1 truncate text-xs text-[var(--ink-secondary)]">
                        {camp.objective}
                      </p>
                      <div className="font-mono-tabular mt-1 text-xs text-[var(--ink-tertiary)]">
                        {formatINRFromPaise(camp.budgetPaise)} · {camp.targetPlatforms.join(', ')}
                        {camp.startDate ? ` · ${camp.startDate}` : ''}
                        {camp.endDate ? ` → ${camp.endDate}` : ''}
                      </div>
                    </button>
                    <div className="flex shrink-0 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          startEditCampaign(camp);
                        }}
                        className="btn-secondary h-8 min-h-8 px-3 text-xs"
                      >
                        Edit
                      </button>
                      {camp.status !== 'archived' ? (
                        <button
                          type="button"
                          onClick={() => {
                            void handleArchiveCampaign(camp.id);
                          }}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-strong)] px-3 text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--danger)]"
                        >
                          <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Archive</span>
                        </button>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {viewingCampaign ? (
              <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--canvas)] p-4 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-[var(--ink)]">{viewingCampaign.title}</h3>
                    <p className="text-xs text-[var(--ink-tertiary)]">
                      Status: {viewingCampaign.status.replace('_', ' ')} ·{' '}
                      {formatINRFromPaise(viewingCampaign.budgetPaise)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setViewingCampaign(null);
                    }}
                    className="text-xs font-semibold text-[var(--ink-secondary)]"
                  >
                    Close
                  </button>
                </div>
                {viewingCampaign.description ? (
                  <p className="mt-2 text-[var(--ink-secondary)]">{viewingCampaign.description}</p>
                ) : null}
                <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="text-[var(--ink-tertiary)]">Target audience</dt>
                    <dd>{viewingCampaign.targetAudience ?? 'Not specified'}</dd>
                  </div>
                  <div>
                    <dt className="text-[var(--ink-tertiary)]">Creator niches</dt>
                    <dd>{viewingCampaign.creatorNiches.join(', ') || 'Not specified'}</dd>
                  </div>
                </dl>
              </div>
            ) : null}
          </section>

          <section className="surface-card space-y-4 rounded-2xl p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              <h2 className="text-base font-bold">Brand Team</h2>
            </div>
            <div className="divide-y divide-[var(--border)]">
              {members.map((member) => (
                <div
                  key={member.userId}
                  className="flex items-center justify-between gap-2 py-2.5 text-sm"
                >
                  <div>
                    <div className="font-semibold">{member.displayName}</div>
                    <div className="text-xs text-[var(--ink-tertiary)]">{member.email}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-md border border-[var(--border)] bg-[var(--canvas)] px-2 py-0.5 text-[11px] font-medium uppercase">
                      {member.memberRole}
                    </span>
                    {canWriteBrand && member.memberRole !== 'owner' ? (
                      <button
                        type="button"
                        onClick={() => {
                          void handleRemoveMember(member.userId);
                        }}
                        className="rounded p-1 text-[var(--ink-tertiary)] hover:text-[var(--danger)]"
                        aria-label={`Remove ${member.displayName}`}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
            {canWriteBrand ? (
              <form onSubmit={(e) => void handleAddMember(e)} className="flex flex-wrap gap-2">
                <input
                  type="email"
                  required
                  value={memberEmail}
                  onChange={(e) => {
                    setMemberEmail(e.target.value);
                  }}
                  className="input-base max-w-xs"
                  placeholder="Registered teammate email"
                />
                <button type="submit" className="btn-secondary">
                  Add member
                </button>
              </form>
            ) : null}
          </section>
        </>
      ) : null}
    </div>
  );
}

function StatCard({ label, value }: { readonly label: string; readonly value: string }) {
  return (
    <div className="surface-card rounded-2xl p-4">
      <div className="text-xs text-[var(--ink-tertiary)]">{label}</div>
      <div className="font-mono-tabular mt-1 text-xl font-bold text-[var(--ink)]">{value}</div>
    </div>
  );
}
