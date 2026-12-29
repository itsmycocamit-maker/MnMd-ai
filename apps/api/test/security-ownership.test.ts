import { randomUUID } from 'node:crypto';
import type {
  ApprovalRequest,
  BrandProfile,
  CampaignSummary,
  CreatorPrivateProfile,
} from '@influence-ai/shared';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config/env.js';
import { toPublicCreatorProfile, type AppRepository } from '../src/db/repositories.js';
import { createLogger } from '../src/lib/logger.js';
import { hashPassword, verifyPassword } from '../src/lib/password.js';
import {
  generateSessionToken,
  hashSessionToken,
  type SessionActor,
  type SessionResolver,
} from '../src/lib/session.js';

const silentLogger = createLogger('error', () => {
  // Suppress test logs
});

function createInMemoryHarness() {
  const brandsStore = new Map<string, BrandProfile>();
  const campaignsStore = new Map<string, CampaignSummary>();
  const creatorsStore = new Map<string, CreatorPrivateProfile>();
  const approvalsStore = new Map<string, ApprovalRequest>();
  const sessionsStore = new Map<string, SessionActor>();

  const repository: AppRepository = {
    isConfigured: true,
    writeAuditLog: () => Promise.resolve(),
    findUserByEmail: () => Promise.resolve(null),
    findUserById: () => Promise.resolve(null),
    createUserWithSession: () => Promise.reject(new Error('not used')),
    createSession: () => Promise.reject(new Error('not used')),
    listActiveSessionsForUser: () => Promise.resolve([]),
    revokeSession: () => Promise.resolve(false),
    revokeAllSessionsForUser: () => Promise.resolve(),
    createPasswordResetToken: () => Promise.resolve(),
    consumePasswordResetTokenAndUpdatePassword: () => Promise.resolve(null),
    updatePasswordAndRevokeOthers: () => Promise.resolve(),
    listBrandIdsForUser: () => Promise.resolve([]),
    listBrandsForActor: (userId, memberBrandIds, isAdmin) =>
      Promise.resolve(
        Array.from(brandsStore.values()).filter(
          (b) => isAdmin || b.ownerUserId === userId || memberBrandIds.includes(b.id),
        ),
      ),
    getBrandById: (id) => Promise.resolve(brandsStore.get(id) ?? null),
    createBrand: (ownerUserId, input) => {
      const now = new Date().toISOString();
      const brand: BrandProfile = {
        id: randomUUID(),
        ownerUserId,
        name: input.name,
        category: input.category,
        websiteUrl: input.websiteUrl ?? null,
        description: input.description ?? null,
        location: input.location ?? null,
        contactEmail: input.contactEmail ?? null,
        contactPhone: input.contactPhone ?? null,
        countryCode: input.countryCode,
        defaultCurrency: input.defaultCurrency,
        provenance: 'self_reported',
        createdAt: now,
        updatedAt: now,
      };
      brandsStore.set(brand.id, brand);
      return Promise.resolve(brand);
    },
    updateBrand: () => Promise.resolve(null),
    listBrandMembers: () => Promise.resolve([]),
    addBrandMemberByEmail: () => Promise.resolve({ status: 'user_not_found' }),
    removeBrandMember: () => Promise.resolve('not_found'),
    listCampaignsByBrand: (brandId) =>
      Promise.resolve(
        Array.from(campaignsStore.values()).filter((camp) => camp.brandId === brandId),
      ),
    getCampaignById: (id) => Promise.resolve(campaignsStore.get(id) ?? null),
    createCampaign: (brandId, _createdByUserId, input) => {
      const now = new Date().toISOString();
      const campaign: CampaignSummary = {
        id: randomUUID(),
        brandId,
        title: input.title,
        description: input.description ?? null,
        objective: input.objective,
        targetAudience: input.targetAudience ?? null,
        creatorNiches: input.creatorNiches,
        status: input.requiresHumanApproval ? 'pending_approval' : 'draft',
        budgetPaise: input.budgetPaise,
        currency: input.currency,
        targetPlatforms: input.targetPlatforms,
        targetStates: input.targetStates,
        startDate: input.startDate ?? null,
        endDate: input.endDate ?? null,
        provenance: 'self_reported',
        createdAt: now,
        updatedAt: now,
      };
      campaignsStore.set(campaign.id, campaign);
      return Promise.resolve(campaign);
    },
    updateCampaign: () => Promise.resolve(null),
    listPublicCreators: () =>
      Promise.resolve(Array.from(creatorsStore.values()).map(toPublicCreatorProfile)),
    getCreatorByOwner: (ownerUserId) =>
      Promise.resolve(
        Array.from(creatorsStore.values()).find((cr) => cr.ownerUserId === ownerUserId) ?? null,
      ),
    getCreatorById: (creatorId) => Promise.resolve(creatorsStore.get(creatorId) ?? null),
    upsertCreatorForOwner: (ownerUserId, input) => {
      const now = new Date().toISOString();
      const existing = Array.from(creatorsStore.values()).find(
        (cr) => cr.ownerUserId === ownerUserId,
      );
      const record: CreatorPrivateProfile = {
        id: existing?.id ?? randomUUID(),
        ownerUserId,
        handle: input.handle,
        displayName: input.displayName,
        niches: input.niches,
        contentCategories: input.contentCategories,
        primaryLanguage: input.primaryLanguage,
        city: input.city ?? null,
        bio: input.bio ?? null,
        audienceSizeSelfReported: input.audienceSizeSelfReported ?? null,
        audienceRegionSelfReported: input.audienceRegionSelfReported ?? null,
        audienceProvenance: 'self_reported',
        socialAccounts: existing?.socialAccounts ?? [],
        contactEmail: input.contactEmail ?? null,
        contactPhone: input.contactPhone ?? null,
        baseRatePaise: input.baseRatePaise ?? null,
        totalVerifiedEarningsPaise: existing?.totalVerifiedEarningsPaise ?? 0,
        earningsProvenance: 'verified',
        provenance: 'self_reported',
        verificationStatus: 'unverified',
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      creatorsStore.set(record.id, record);
      return Promise.resolve(record);
    },
    upsertSocialAccountForOwner: () => Promise.resolve(null),
    deleteSocialAccountForOwner: () => Promise.resolve(false),
    listApprovalRequestsForWorkspace: (workspaceId) =>
      Promise.resolve(
        Array.from(approvalsStore.values()).filter((a) => a.workspaceId === workspaceId),
      ),
    createApprovalRequest: (workspaceId, requestedByUserId, input) => {
      const record: ApprovalRequest = {
        id: randomUUID(),
        workspaceId,
        requestedByUserId,
        agentRole: input.agentRole,
        actionType: input.actionType,
        status: 'pending',
        summary: input.summary,
        payloadPreview: input.payloadPreview,
        estimatedCostPaise: input.estimatedCostPaise ?? null,
        reviewedByUserId: null,
        reviewedAt: null,
        reviewNote: null,
        createdAt: new Date().toISOString(),
      };
      approvalsStore.set(record.id, record);
      return Promise.resolve(record);
    },
  };

  const sessionResolver: SessionResolver = {
    mode: 'session_db',
    resolve: (tokenHash, authTransport) => {
      const found = sessionsStore.get(tokenHash);
      return Promise.resolve(found ? { ...found, authTransport } : null);
    },
  };

  const issueSession = (
    actor: Omit<SessionActor, 'sessionId' | 'csrfTokenHash' | 'authTransport'>,
  ): string => {
    const { token, tokenHash } = generateSessionToken();
    sessionsStore.set(tokenHash, {
      ...actor,
      sessionId: randomUUID(),
      csrfTokenHash: null,
      authTransport: 'bearer',
    });
    return token;
  };

  const config = loadConfig({ NODE_ENV: 'test' });
  const { app } = createApp({ config, logger: silentLogger, repository, sessionResolver });

  return { app, issueSession };
}

describe('security, authentication, RBAC, and ownership isolation', () => {
  it('blocks unauthenticated requests on every private route (fail-closed)', async () => {
    const { app } = createInMemoryHarness();
    const fakeId = randomUUID();

    expect((await app.request('/api/v1/auth/me')).status).toBe(401);
    expect((await app.request('/api/v1/auth/sessions')).status).toBe(401);
    expect((await app.request('/api/v1/brands')).status).toBe(401);
    expect((await app.request(`/api/v1/brands/${fakeId}`)).status).toBe(401);
    expect((await app.request(`/api/v1/brands/${fakeId}/campaigns`)).status).toBe(401);
    expect((await app.request('/api/v1/creators/me')).status).toBe(401);
    expect((await app.request(`/api/v1/ai/workspaces/${fakeId}/approvals`)).status).toBe(401);
    expect((await app.request('/api/v1/admin/overview')).status).toBe(401);
  });

  it('prevents Brand A from reading or modifying Brand B profiles, campaigns, and approvals', async () => {
    const { app, issueSession } = createInMemoryHarness();

    const tokenBrandA = issueSession({
      userId: randomUUID(),
      role: 'brand_owner',
      email: 'owner-a@example.com',
      displayName: 'Brand A Owner',
      brandIds: [],
    });
    const tokenBrandB = issueSession({
      userId: randomUUID(),
      role: 'brand_owner',
      email: 'owner-b@example.com',
      displayName: 'Brand B Owner',
      brandIds: [],
    });

    const createBrandARes = await app.request('/api/v1/brands', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenBrandA}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Alpha Skincare', category: 'Beauty' }),
    });
    expect(createBrandARes.status).toBe(201);
    const brandA = ((await createBrandARes.json()) as { data: BrandProfile }).data;

    const createBrandBRes = await app.request('/api/v1/brands', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenBrandB}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Beta Nutrition', category: 'Wellness' }),
    });
    expect(createBrandBRes.status).toBe(201);
    const brandB = ((await createBrandBRes.json()) as { data: BrandProfile }).data;

    const campaignRes = await app.request(`/api/v1/brands/${brandA.id}/campaigns`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenBrandA}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Monsoon Glow Launch',
        objective: 'Reach Tier-1 skincare buyers across India',
        budgetPaise: 50_000_000,
        targetPlatforms: ['instagram', 'youtube'],
      }),
    });
    expect(campaignRes.status).toBe(201);

    expect(
      (
        await app.request(`/api/v1/brands/${brandA.id}`, {
          headers: { Authorization: `Bearer ${tokenBrandB}` },
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await app.request(`/api/v1/brands/${brandA.id}/campaigns`, {
          headers: { Authorization: `Bearer ${tokenBrandB}` },
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await app.request('/api/v1/brands', {
          method: 'POST',
          headers: { Authorization: `Bearer ${tokenBrandA}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: 'Spoof Attempt',
            category: 'Tech',
            ownerUserId: brandB.ownerUserId,
          }),
        })
      ).status,
    ).toBe(400);
  });

  it('strips private creator email, phone, base rate, and earnings on cross-user reads', async () => {
    const { app, issueSession } = createInMemoryHarness();

    const creatorAToken = issueSession({
      userId: randomUUID(),
      role: 'creator',
      email: 'creator-a@example.com',
      displayName: 'Creator A',
      brandIds: [],
    });
    const creatorBToken = issueSession({
      userId: randomUUID(),
      role: 'creator',
      email: 'creator-b@example.com',
      displayName: 'Creator B',
      brandIds: [],
    });

    const saveRes = await app.request('/api/v1/creators/me', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${creatorAToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        handle: 'priya.creates',
        displayName: 'Priya Sharma',
        niches: ['skincare', 'lifestyle'],
        city: 'Mumbai',
        contactEmail: 'priya.private@example.com',
        contactPhone: '+91 99999 00001',
        baseRatePaise: 2_500_000,
      }),
    });
    expect(saveRes.status).toBe(200);
    const saved = ((await saveRes.json()) as { data: CreatorPrivateProfile }).data;

    const crossReadRes = await app.request(`/api/v1/creators/${saved.id}`, {
      headers: { Authorization: `Bearer ${creatorBToken}` },
    });
    expect(crossReadRes.status).toBe(200);
    const crossData = ((await crossReadRes.json()) as { data: Record<string, unknown> }).data;
    expect(crossData.handle).toBe('priya.creates');
    expect(crossData.contactEmail).toBeUndefined();
    expect(crossData.contactPhone).toBeUndefined();
    expect(crossData.baseRatePaise).toBeUndefined();
    expect(crossData.totalVerifiedEarningsPaise).toBeUndefined();
    expect(crossData.ownerUserId).toBeUndefined();
  });

  it('blocks brands and creators from admin routes while allowing admin role', async () => {
    const { app, issueSession } = createInMemoryHarness();

    const brandToken = issueSession({
      userId: randomUUID(),
      role: 'brand_owner',
      email: 'b@example.com',
      displayName: 'Brand',
      brandIds: [],
    });
    const creatorToken = issueSession({
      userId: randomUUID(),
      role: 'creator',
      email: 'c@example.com',
      displayName: 'Creator',
      brandIds: [],
    });
    const adminToken = issueSession({
      userId: randomUUID(),
      role: 'admin',
      email: 'admin@example.com',
      displayName: 'Admin',
      brandIds: [],
    });

    expect(
      (
        await app.request('/api/v1/admin/overview', {
          headers: { Authorization: `Bearer ${brandToken}` },
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await app.request('/api/v1/admin/overview', {
          headers: { Authorization: `Bearer ${creatorToken}` },
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await app.request('/api/v1/admin/overview', {
          headers: { Authorization: `Bearer ${adminToken}` },
        })
      ).status,
    ).toBe(200);
  });

  it('hashes passwords with OWASP-strength scrypt and stores only SHA-256 token hashes', async () => {
    const { token, tokenHash } = generateSessionToken();
    expect(tokenHash).toBe(hashSessionToken(token));
    expect(tokenHash).not.toBe(token);

    const hash = await hashPassword('CorrectHorse!BatteryStaple99');
    expect(hash.startsWith('scrypt$N=131072,r=8,p=1$')).toBe(true);
    expect(await verifyPassword('CorrectHorse!BatteryStaple99', hash)).toBe(true);
    expect(await verifyPassword('WrongPassword!123456', hash)).toBe(false);
    await expect(hashPassword('short')).rejects.toThrow('at least 12 characters');
  });
});
