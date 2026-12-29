import type {
  AddBrandMemberInput,
  ApprovalRequest,
  BrandMemberSummary,
  BrandProfile,
  CampaignStatus,
  CampaignSummary,
  CreateApprovalRequestInput,
  CreateBrandInput,
  CreateCampaignInput,
  CreatorPrivateProfile,
  CreatorPublicProfile,
  SessionSummary,
  SocialAccountSummary,
  UpdateBrandInput,
  UpdateCampaignInput,
  UpsertCreatorProfileInput,
  UpsertSocialAccountInput,
  UserSummary,
} from '@influence-ai/shared';
import { and, desc, eq, gt, inArray, isNull, or } from 'drizzle-orm';
import type { AppDatabase } from './client.js';
import {
  approvalRequests,
  auditLogs,
  brandMembers,
  brands,
  campaigns,
  creatorProfiles,
  passwordResetTokens,
  sessions,
  socialAccounts,
  users,
} from './schema.js';

export interface AuthUserRecord {
  readonly user: UserSummary;
  readonly passwordHash: string;
  readonly isActive: boolean;
}

export interface AuditEventInput {
  readonly actorUserId: string | null;
  readonly action: string;
  readonly resourceType: string;
  readonly resourceId?: string | null;
  readonly requestId?: string | null;
  readonly metadata?: Record<string, unknown>;
}

export interface AppRepository {
  readonly isConfigured: boolean;
  // Audit
  writeAuditLog(input: AuditEventInput): Promise<void>;
  // Auth & Users
  findUserByEmail(email: string): Promise<AuthUserRecord | null>;
  findUserById(userId: string): Promise<AuthUserRecord | null>;
  createUserWithSession(input: {
    readonly email: string;
    readonly passwordHash: string;
    readonly displayName: string;
    readonly role: 'brand_owner' | 'creator';
    readonly locale: string;
    readonly sessionTokenHash: string;
    readonly csrfTokenHash: string;
    readonly expiresAt: Date;
    readonly userAgent: string | null;
    readonly requestId: string | null;
  }): Promise<{ readonly user: UserSummary; readonly sessionId: string }>;
  createSession(input: {
    readonly userId: string;
    readonly sessionTokenHash: string;
    readonly csrfTokenHash: string;
    readonly expiresAt: Date;
    readonly userAgent: string | null;
  }): Promise<{ readonly sessionId: string }>;
  listActiveSessionsForUser(
    userId: string,
    currentSessionId: string,
  ): Promise<readonly SessionSummary[]>;
  revokeSession(userId: string, sessionId: string): Promise<boolean>;
  revokeAllSessionsForUser(userId: string, exceptSessionId?: string): Promise<void>;
  createPasswordResetToken(input: {
    readonly userId: string;
    readonly tokenHash: string;
    readonly expiresAt: Date;
  }): Promise<void>;
  consumePasswordResetTokenAndUpdatePassword(input: {
    readonly tokenHash: string;
    readonly newPasswordHash: string;
    readonly requestId: string | null;
  }): Promise<{ readonly userId: string } | null>;
  updatePasswordAndRevokeOthers(input: {
    readonly userId: string;
    readonly newPasswordHash: string;
    readonly currentSessionId: string;
    readonly requestId: string | null;
  }): Promise<void>;
  listBrandIdsForUser(userId: string): Promise<readonly string[]>;
  // Brands & Members
  listBrandsForActor(
    userId: string,
    memberBrandIds: readonly string[],
    isAdmin: boolean,
  ): Promise<readonly BrandProfile[]>;
  getBrandById(brandId: string): Promise<BrandProfile | null>;
  createBrand(
    ownerUserId: string,
    input: CreateBrandInput,
    requestId: string | null,
  ): Promise<BrandProfile>;
  updateBrand(
    brandId: string,
    actorUserId: string,
    input: UpdateBrandInput,
    requestId: string | null,
  ): Promise<BrandProfile | null>;
  listBrandMembers(brandId: string): Promise<readonly BrandMemberSummary[]>;
  addBrandMemberByEmail(
    brandId: string,
    actorUserId: string,
    input: AddBrandMemberInput,
    requestId: string | null,
  ): Promise<{
    readonly status: 'added' | 'already_member' | 'user_not_found';
    readonly member?: BrandMemberSummary;
  }>;
  removeBrandMember(
    brandId: string,
    actorUserId: string,
    targetUserId: string,
    requestId: string | null,
  ): Promise<'removed' | 'cannot_remove_owner' | 'not_found'>;
  // Campaigns
  listCampaignsByBrand(
    brandId: string,
    options?: { readonly status?: CampaignStatus; readonly includeArchived?: boolean },
  ): Promise<readonly CampaignSummary[]>;
  getCampaignById(campaignId: string): Promise<CampaignSummary | null>;
  createCampaign(
    brandId: string,
    createdByUserId: string,
    input: CreateCampaignInput,
    requestId: string | null,
  ): Promise<CampaignSummary>;
  updateCampaign(
    campaignId: string,
    actorUserId: string,
    input: UpdateCampaignInput,
    requestId: string | null,
  ): Promise<CampaignSummary | null>;
  // Creators & Social Accounts
  listPublicCreators(): Promise<readonly CreatorPublicProfile[]>;
  getCreatorByOwner(ownerUserId: string): Promise<CreatorPrivateProfile | null>;
  getCreatorById(creatorId: string): Promise<CreatorPrivateProfile | null>;
  upsertCreatorForOwner(
    ownerUserId: string,
    input: UpsertCreatorProfileInput,
    requestId: string | null,
  ): Promise<CreatorPrivateProfile>;
  upsertSocialAccountForOwner(
    ownerUserId: string,
    input: UpsertSocialAccountInput,
    requestId: string | null,
  ): Promise<SocialAccountSummary | null>;
  deleteSocialAccountForOwner(
    ownerUserId: string,
    accountId: string,
    requestId: string | null,
  ): Promise<boolean>;
  // AI Approvals
  listApprovalRequestsForWorkspace(workspaceId: string): Promise<readonly ApprovalRequest[]>;
  createApprovalRequest(
    workspaceId: string,
    requestedByUserId: string,
    input: CreateApprovalRequestInput,
  ): Promise<ApprovalRequest>;
}

/**
 * Strips all private creator fields before returning a profile to anyone
 * other than the creator owner or an authorised admin.
 */
export function toPublicCreatorProfile(creator: CreatorPrivateProfile): CreatorPublicProfile {
  return {
    id: creator.id,
    handle: creator.handle,
    displayName: creator.displayName,
    niches: creator.niches,
    contentCategories: creator.contentCategories,
    primaryLanguage: creator.primaryLanguage,
    city: creator.city,
    bio: creator.bio,
    audienceSizeSelfReported: creator.audienceSizeSelfReported,
    audienceRegionSelfReported: creator.audienceRegionSelfReported,
    audienceProvenance: creator.audienceProvenance,
    socialAccounts: creator.socialAccounts,
    provenance: creator.provenance,
    verificationStatus: creator.verificationStatus,
    createdAt: creator.createdAt,
  };
}

function mapUser(row: typeof users.$inferSelect): UserSummary {
  return {
    id: row.id,
    email: row.email,
    displayName: row.displayName,
    role: row.role,
    locale: row.locale === 'hi-Latn-IN' ? 'hi-Latn-IN' : 'en-IN',
    createdAt: row.createdAt.toISOString(),
  };
}

function mapBrand(row: typeof brands.$inferSelect): BrandProfile {
  return {
    id: row.id,
    ownerUserId: row.ownerUserId,
    name: row.name,
    category: row.category,
    websiteUrl: row.websiteUrl,
    description: row.description,
    location: row.location,
    contactEmail: row.contactEmail,
    contactPhone: row.contactPhone,
    countryCode: row.countryCode,
    defaultCurrency: row.defaultCurrency as 'INR' | 'USD',
    provenance: row.provenance,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function mapCampaign(row: typeof campaigns.$inferSelect): CampaignSummary {
  return {
    id: row.id,
    brandId: row.brandId,
    title: row.title,
    description: row.description,
    objective: row.objective,
    targetAudience: row.targetAudience,
    creatorNiches: row.creatorNiches,
    status: row.status,
    budgetPaise: row.budgetPaise,
    currency: row.currency as 'INR' | 'USD',
    targetPlatforms: row.targetPlatforms as CampaignSummary['targetPlatforms'],
    targetStates: row.targetStates,
    startDate: row.startDate,
    endDate: row.endDate,
    provenance: row.provenance,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function mapSocialAccount(row: typeof socialAccounts.$inferSelect): SocialAccountSummary {
  return {
    id: row.id,
    platform: row.platform,
    username: row.username,
    followerCount: row.followerCount,
    followerProvenance: row.followerProvenance,
    isAuthorizedOAuth: row.isAuthorizedOAuth,
    lastSyncedAt: row.lastSyncedAt ? row.lastSyncedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

function mapCreator(
  row: typeof creatorProfiles.$inferSelect,
  accounts: readonly SocialAccountSummary[],
): CreatorPrivateProfile {
  return {
    id: row.id,
    ownerUserId: row.ownerUserId,
    handle: row.handle,
    displayName: row.displayName,
    niches: row.niches,
    contentCategories: row.contentCategories,
    primaryLanguage: row.primaryLanguage,
    city: row.city,
    bio: row.bio,
    audienceSizeSelfReported: row.audienceSizeSelfReported,
    audienceRegionSelfReported: row.audienceRegionSelfReported,
    audienceProvenance: row.audienceProvenance,
    socialAccounts: [...accounts],
    contactEmail: row.contactEmail,
    contactPhone: row.contactPhone,
    baseRatePaise: row.baseRatePaise,
    totalVerifiedEarningsPaise: row.totalVerifiedEarningsPaise,
    earningsProvenance: row.earningsProvenance,
    provenance: row.provenance,
    verificationStatus: row.verificationStatus,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function mapApproval(row: typeof approvalRequests.$inferSelect): ApprovalRequest {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    requestedByUserId: row.requestedByUserId,
    agentRole: row.agentRole,
    actionType: row.actionType,
    status: row.status,
    summary: row.summary,
    payloadPreview: row.payloadPreview,
    estimatedCostPaise: row.estimatedCostPaise,
    reviewedByUserId: row.reviewedByUserId,
    reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
    reviewNote: row.reviewNote,
    createdAt: row.createdAt.toISOString(),
  };
}

export function createDrizzleRepository(db: AppDatabase): AppRepository {
  async function loadSocialAccounts(
    creatorProfileId: string,
  ): Promise<readonly SocialAccountSummary[]> {
    const rows = await db
      .select()
      .from(socialAccounts)
      .where(eq(socialAccounts.creatorProfileId, creatorProfileId));
    return rows.map(mapSocialAccount);
  }

  return {
    isConfigured: true,

    async writeAuditLog(input) {
      await db.insert(auditLogs).values({
        actorUserId: input.actorUserId,
        action: input.action,
        resourceType: input.resourceType,
        resourceId: input.resourceId ?? null,
        requestId: input.requestId ?? null,
        metadata: input.metadata ?? {},
      });
    },

    async findUserByEmail(email) {
      const normalized = email.trim().toLowerCase();
      const [row] = await db.select().from(users).where(eq(users.email, normalized)).limit(1);
      if (!row) return null;
      return { user: mapUser(row), passwordHash: row.passwordHash, isActive: row.isActive };
    },

    async findUserById(userId) {
      const [row] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
      if (!row) return null;
      return { user: mapUser(row), passwordHash: row.passwordHash, isActive: row.isActive };
    },

    async createUserWithSession(input) {
      return db.transaction(async (tx) => {
        const [userRow] = await tx
          .insert(users)
          .values({
            email: input.email.trim().toLowerCase(),
            passwordHash: input.passwordHash,
            displayName: input.displayName,
            role: input.role,
            locale: input.locale,
          })
          .returning();
        if (!userRow) throw new Error('Failed to create user.');

        const [sessionRow] = await tx
          .insert(sessions)
          .values({
            userId: userRow.id,
            tokenHash: input.sessionTokenHash,
            csrfTokenHash: input.csrfTokenHash,
            expiresAt: input.expiresAt,
            userAgent: input.userAgent,
            lastSeenAt: new Date(),
          })
          .returning();
        if (!sessionRow) throw new Error('Failed to create session.');

        await tx.insert(auditLogs).values({
          actorUserId: userRow.id,
          action: 'auth.register',
          resourceType: 'user',
          resourceId: userRow.id,
          requestId: input.requestId,
          metadata: { role: input.role },
        });

        return { user: mapUser(userRow), sessionId: sessionRow.id };
      });
    },

    async createSession(input) {
      const [row] = await db
        .insert(sessions)
        .values({
          userId: input.userId,
          tokenHash: input.sessionTokenHash,
          csrfTokenHash: input.csrfTokenHash,
          expiresAt: input.expiresAt,
          userAgent: input.userAgent,
          lastSeenAt: new Date(),
        })
        .returning({ id: sessions.id });
      if (!row) throw new Error('Failed to create session.');
      return { sessionId: row.id };
    },

    async listActiveSessionsForUser(userId, currentSessionId) {
      const now = new Date();
      const rows = await db
        .select({
          id: sessions.id,
          userAgent: sessions.userAgent,
          createdAt: sessions.createdAt,
          lastSeenAt: sessions.lastSeenAt,
          expiresAt: sessions.expiresAt,
        })
        .from(sessions)
        .where(
          and(eq(sessions.userId, userId), isNull(sessions.revokedAt), gt(sessions.expiresAt, now)),
        )
        .orderBy(desc(sessions.createdAt));

      return rows.map((row) => ({
        id: row.id,
        userAgent: row.userAgent,
        createdAt: row.createdAt.toISOString(),
        lastSeenAt: row.lastSeenAt ? row.lastSeenAt.toISOString() : null,
        expiresAt: row.expiresAt.toISOString(),
        isCurrent: row.id === currentSessionId,
      }));
    },

    async revokeSession(userId, sessionId) {
      const [updated] = await db
        .update(sessions)
        .set({ revokedAt: new Date() })
        .where(
          and(eq(sessions.id, sessionId), eq(sessions.userId, userId), isNull(sessions.revokedAt)),
        )
        .returning({ id: sessions.id });
      return Boolean(updated);
    },

    async revokeAllSessionsForUser(userId, exceptSessionId) {
      const rows = await db
        .select({ id: sessions.id })
        .from(sessions)
        .where(and(eq(sessions.userId, userId), isNull(sessions.revokedAt)));
      const targetIds = rows
        .map((r) => r.id)
        .filter((id) => (exceptSessionId ? id !== exceptSessionId : true));
      if (targetIds.length === 0) return;
      await db
        .update(sessions)
        .set({ revokedAt: new Date() })
        .where(inArray(sessions.id, targetIds));
    },

    async createPasswordResetToken(input) {
      await db.insert(passwordResetTokens).values({
        userId: input.userId,
        tokenHash: input.tokenHash,
        expiresAt: input.expiresAt,
      });
    },

    async consumePasswordResetTokenAndUpdatePassword(input) {
      return db.transaction(async (tx) => {
        const now = new Date();
        const [tokenRow] = await tx
          .select()
          .from(passwordResetTokens)
          .where(
            and(
              eq(passwordResetTokens.tokenHash, input.tokenHash),
              isNull(passwordResetTokens.usedAt),
              gt(passwordResetTokens.expiresAt, now),
            ),
          )
          .limit(1);
        if (!tokenRow) return null;

        await tx
          .update(passwordResetTokens)
          .set({ usedAt: now })
          .where(eq(passwordResetTokens.id, tokenRow.id));

        await tx
          .update(users)
          .set({ passwordHash: input.newPasswordHash, updatedAt: now })
          .where(eq(users.id, tokenRow.userId));

        await tx
          .update(sessions)
          .set({ revokedAt: now })
          .where(and(eq(sessions.userId, tokenRow.userId), isNull(sessions.revokedAt)));

        await tx.insert(auditLogs).values({
          actorUserId: tokenRow.userId,
          action: 'auth.password_reset_confirmed',
          resourceType: 'user',
          resourceId: tokenRow.userId,
          requestId: input.requestId,
          metadata: { sessionsRevoked: true },
        });

        return { userId: tokenRow.userId };
      });
    },

    async updatePasswordAndRevokeOthers(input) {
      await db.transaction(async (tx) => {
        const now = new Date();
        await tx
          .update(users)
          .set({ passwordHash: input.newPasswordHash, updatedAt: now })
          .where(eq(users.id, input.userId));

        const otherRows = await tx
          .select({ id: sessions.id })
          .from(sessions)
          .where(and(eq(sessions.userId, input.userId), isNull(sessions.revokedAt)));
        const idsToRevoke = otherRows
          .map((r) => r.id)
          .filter((id) => id !== input.currentSessionId);
        if (idsToRevoke.length > 0) {
          await tx
            .update(sessions)
            .set({ revokedAt: now })
            .where(inArray(sessions.id, idsToRevoke));
        }

        await tx.insert(auditLogs).values({
          actorUserId: input.userId,
          action: 'auth.password_changed',
          resourceType: 'user',
          resourceId: input.userId,
          requestId: input.requestId,
          metadata: { otherSessionsRevoked: idsToRevoke.length },
        });
      });
    },

    async listBrandIdsForUser(userId) {
      const owned = await db
        .select({ id: brands.id })
        .from(brands)
        .where(eq(brands.ownerUserId, userId));
      const member = await db
        .select({ brandId: brandMembers.brandId })
        .from(brandMembers)
        .where(eq(brandMembers.userId, userId));
      return Array.from(new Set([...owned.map((r) => r.id), ...member.map((r) => r.brandId)]));
    },

    async listBrandsForActor(userId, memberBrandIds, isAdmin) {
      if (isAdmin) {
        const rows = await db.select().from(brands).orderBy(desc(brands.createdAt));
        return rows.map(mapBrand);
      }
      const condition =
        memberBrandIds.length > 0
          ? or(eq(brands.ownerUserId, userId), inArray(brands.id, [...memberBrandIds]))
          : eq(brands.ownerUserId, userId);
      const rows = await db.select().from(brands).where(condition).orderBy(desc(brands.createdAt));
      return rows.map(mapBrand);
    },

    async getBrandById(brandId) {
      const [row] = await db.select().from(brands).where(eq(brands.id, brandId)).limit(1);
      return row ? mapBrand(row) : null;
    },

    async createBrand(ownerUserId, input, requestId) {
      return db.transaction(async (tx) => {
        const [row] = await tx
          .insert(brands)
          .values({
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
          })
          .returning();
        if (!row) throw new Error('Failed to insert brand record.');

        await tx.insert(brandMembers).values({
          brandId: row.id,
          userId: ownerUserId,
          memberRole: 'owner',
        });

        await tx.insert(auditLogs).values({
          actorUserId: ownerUserId,
          action: 'brand.created',
          resourceType: 'brand',
          resourceId: row.id,
          requestId,
          metadata: { category: row.category, countryCode: row.countryCode },
        });

        return mapBrand(row);
      });
    },

    async updateBrand(brandId, actorUserId, input, requestId) {
      return db.transaction(async (tx) => {
        const patch: Partial<typeof brands.$inferInsert> = {
          updatedAt: new Date(),
        };
        if (input.name !== undefined) patch.name = input.name;
        if (input.category !== undefined) patch.category = input.category;
        if (input.websiteUrl !== undefined) patch.websiteUrl = input.websiteUrl;
        if (input.description !== undefined) patch.description = input.description;
        if (input.location !== undefined) patch.location = input.location;
        if (input.contactEmail !== undefined) patch.contactEmail = input.contactEmail;
        if (input.contactPhone !== undefined) patch.contactPhone = input.contactPhone;
        if (input.countryCode !== undefined) patch.countryCode = input.countryCode;
        if (input.defaultCurrency !== undefined) patch.defaultCurrency = input.defaultCurrency;

        const [row] = await tx.update(brands).set(patch).where(eq(brands.id, brandId)).returning();
        if (!row) return null;

        await tx.insert(auditLogs).values({
          actorUserId,
          action: 'brand.updated',
          resourceType: 'brand',
          resourceId: brandId,
          requestId,
          metadata: { fields: Object.keys(input) },
        });

        return mapBrand(row);
      });
    },

    async listBrandMembers(brandId) {
      const rows = await db
        .select({
          userId: brandMembers.userId,
          memberRole: brandMembers.memberRole,
          createdAt: brandMembers.createdAt,
          email: users.email,
          displayName: users.displayName,
        })
        .from(brandMembers)
        .innerJoin(users, eq(brandMembers.userId, users.id))
        .where(eq(brandMembers.brandId, brandId));

      return rows.map((row) => ({
        userId: row.userId,
        email: row.email,
        displayName: row.displayName,
        memberRole: row.memberRole === 'owner' ? 'owner' : 'member',
        createdAt: row.createdAt.toISOString(),
      }));
    },

    async addBrandMemberByEmail(brandId, actorUserId, input, requestId) {
      const normalized = input.email.trim().toLowerCase();
      const [userRow] = await db.select().from(users).where(eq(users.email, normalized)).limit(1);
      if (!userRow) {
        return { status: 'user_not_found' };
      }

      const [existing] = await db
        .select()
        .from(brandMembers)
        .where(and(eq(brandMembers.brandId, brandId), eq(brandMembers.userId, userRow.id)))
        .limit(1);
      if (existing) {
        return { status: 'already_member' };
      }

      const [inserted] = await db
        .insert(brandMembers)
        .values({
          brandId,
          userId: userRow.id,
          memberRole: 'member',
        })
        .returning();
      if (!inserted) throw new Error('Failed to add brand member.');

      await db.insert(auditLogs).values({
        actorUserId,
        action: 'brand.member_added',
        resourceType: 'brand',
        resourceId: brandId,
        requestId,
        metadata: { addedUserId: userRow.id },
      });

      return {
        status: 'added',
        member: {
          userId: userRow.id,
          email: userRow.email,
          displayName: userRow.displayName,
          memberRole: 'member',
          createdAt: inserted.createdAt.toISOString(),
        },
      };
    },

    async removeBrandMember(brandId, actorUserId, targetUserId, requestId) {
      const [existing] = await db
        .select()
        .from(brandMembers)
        .where(and(eq(brandMembers.brandId, brandId), eq(brandMembers.userId, targetUserId)))
        .limit(1);
      if (!existing) return 'not_found';
      if (existing.memberRole === 'owner') return 'cannot_remove_owner';

      await db
        .delete(brandMembers)
        .where(and(eq(brandMembers.brandId, brandId), eq(brandMembers.userId, targetUserId)));

      await db.insert(auditLogs).values({
        actorUserId,
        action: 'brand.member_removed',
        resourceType: 'brand',
        resourceId: brandId,
        requestId,
        metadata: { removedUserId: targetUserId },
      });

      return 'removed';
    },

    async listCampaignsByBrand(brandId, options) {
      const rows = await db
        .select()
        .from(campaigns)
        .where(eq(campaigns.brandId, brandId))
        .orderBy(desc(campaigns.createdAt));

      return rows
        .filter((row) => {
          if (options?.status) return row.status === options.status;
          if (!options?.includeArchived) return row.status !== 'archived';
          return true;
        })
        .map(mapCampaign);
    },

    async getCampaignById(campaignId) {
      const [row] = await db.select().from(campaigns).where(eq(campaigns.id, campaignId)).limit(1);
      return row ? mapCampaign(row) : null;
    },

    async createCampaign(brandId, createdByUserId, input, requestId) {
      return db.transaction(async (tx) => {
        const [row] = await tx
          .insert(campaigns)
          .values({
            brandId,
            createdByUserId,
            title: input.title,
            description: input.description ?? null,
            objective: input.objective,
            targetAudience: input.targetAudience ?? null,
            creatorNiches: input.creatorNiches,
            budgetPaise: input.budgetPaise,
            currency: input.currency,
            targetPlatforms: input.targetPlatforms,
            targetStates: input.targetStates,
            startDate: input.startDate ?? null,
            endDate: input.endDate ?? null,
            requiresHumanApproval: input.requiresHumanApproval,
            status: input.requiresHumanApproval ? 'pending_approval' : 'draft',
            provenance: 'self_reported',
          })
          .returning();
        if (!row) throw new Error('Failed to insert campaign record.');

        await tx.insert(auditLogs).values({
          actorUserId: createdByUserId,
          action: 'campaign.created',
          resourceType: 'campaign',
          resourceId: row.id,
          requestId,
          metadata: { brandId, budgetPaise: row.budgetPaise, status: row.status },
        });

        return mapCampaign(row);
      });
    },

    async updateCampaign(campaignId, actorUserId, input, requestId) {
      return db.transaction(async (tx) => {
        const patch: Partial<typeof campaigns.$inferInsert> = {
          updatedAt: new Date(),
        };
        if (input.title !== undefined) patch.title = input.title;
        if (input.description !== undefined) patch.description = input.description;
        if (input.objective !== undefined) patch.objective = input.objective;
        if (input.targetAudience !== undefined) patch.targetAudience = input.targetAudience;
        if (input.creatorNiches !== undefined) patch.creatorNiches = input.creatorNiches;
        if (input.budgetPaise !== undefined) patch.budgetPaise = input.budgetPaise;
        if (input.currency !== undefined) patch.currency = input.currency;
        if (input.targetPlatforms !== undefined) patch.targetPlatforms = input.targetPlatforms;
        if (input.targetStates !== undefined) patch.targetStates = input.targetStates;
        if (input.startDate !== undefined) patch.startDate = input.startDate;
        if (input.endDate !== undefined) patch.endDate = input.endDate;
        if (input.status !== undefined) patch.status = input.status;

        const [row] = await tx
          .update(campaigns)
          .set(patch)
          .where(eq(campaigns.id, campaignId))
          .returning();
        if (!row) return null;

        await tx.insert(auditLogs).values({
          actorUserId,
          action: input.status === 'archived' ? 'campaign.archived' : 'campaign.updated',
          resourceType: 'campaign',
          resourceId: campaignId,
          requestId,
          metadata: { brandId: row.brandId, fields: Object.keys(input) },
        });

        return mapCampaign(row);
      });
    },

    async listPublicCreators() {
      const rows = await db.select().from(creatorProfiles).orderBy(desc(creatorProfiles.createdAt));
      const profiles = await Promise.all(
        rows.map(async (row) => {
          const accounts = await loadSocialAccounts(row.id);
          return toPublicCreatorProfile(mapCreator(row, accounts));
        }),
      );
      return profiles;
    },

    async getCreatorByOwner(ownerUserId) {
      const [row] = await db
        .select()
        .from(creatorProfiles)
        .where(eq(creatorProfiles.ownerUserId, ownerUserId))
        .limit(1);
      if (!row) return null;
      return mapCreator(row, await loadSocialAccounts(row.id));
    },

    async getCreatorById(creatorId) {
      const [row] = await db
        .select()
        .from(creatorProfiles)
        .where(eq(creatorProfiles.id, creatorId))
        .limit(1);
      if (!row) return null;
      return mapCreator(row, await loadSocialAccounts(row.id));
    },

    async upsertCreatorForOwner(ownerUserId, input, requestId) {
      return db.transaction(async (tx) => {
        const [existing] = await tx
          .select()
          .from(creatorProfiles)
          .where(eq(creatorProfiles.ownerUserId, ownerUserId))
          .limit(1);

        let saved: typeof creatorProfiles.$inferSelect | undefined;
        let action = 'creator.created';

        if (existing) {
          action = 'creator.updated';
          const [updated] = await tx
            .update(creatorProfiles)
            .set({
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
              contactEmail: input.contactEmail ?? null,
              contactPhone: input.contactPhone ?? null,
              baseRatePaise: input.baseRatePaise ?? null,
              updatedAt: new Date(),
            })
            .where(eq(creatorProfiles.ownerUserId, ownerUserId))
            .returning();
          saved = updated;
        } else {
          const [inserted] = await tx
            .insert(creatorProfiles)
            .values({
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
              contactEmail: input.contactEmail ?? null,
              contactPhone: input.contactPhone ?? null,
              baseRatePaise: input.baseRatePaise ?? null,
              provenance: 'self_reported',
              verificationStatus: 'unverified',
            })
            .returning();
          saved = inserted;
        }

        if (!saved) throw new Error('Failed to save creator profile.');

        await tx.insert(auditLogs).values({
          actorUserId: ownerUserId,
          action,
          resourceType: 'creator_profile',
          resourceId: saved.id,
          requestId,
          metadata: { handle: saved.handle },
        });

        const accountRows = await tx
          .select()
          .from(socialAccounts)
          .where(eq(socialAccounts.creatorProfileId, saved.id));
        return mapCreator(saved, accountRows.map(mapSocialAccount));
      });
    },

    async upsertSocialAccountForOwner(ownerUserId, input, requestId) {
      const [profile] = await db
        .select({ id: creatorProfiles.id })
        .from(creatorProfiles)
        .where(eq(creatorProfiles.ownerUserId, ownerUserId))
        .limit(1);
      if (!profile) return null;

      const normalizedUsername = input.username.replace(/^@/, '').trim();
      const [existing] = await db
        .select()
        .from(socialAccounts)
        .where(
          and(
            eq(socialAccounts.creatorProfileId, profile.id),
            eq(socialAccounts.platform, input.platform),
          ),
        )
        .limit(1);

      let row: typeof socialAccounts.$inferSelect | undefined;
      if (existing) {
        const [updated] = await db
          .update(socialAccounts)
          .set({
            username: normalizedUsername,
            followerCount: input.followerCountSelfReported ?? null,
            // Never claim verification without an authorised OAuth snapshot.
            followerProvenance: 'self_reported',
            isAuthorizedOAuth: false,
          })
          .where(eq(socialAccounts.id, existing.id))
          .returning();
        row = updated;
      } else {
        const [inserted] = await db
          .insert(socialAccounts)
          .values({
            creatorProfileId: profile.id,
            platform: input.platform,
            username: normalizedUsername,
            followerCount: input.followerCountSelfReported ?? null,
            followerProvenance: 'self_reported',
            isAuthorizedOAuth: false,
          })
          .returning();
        row = inserted;
      }

      if (!row) throw new Error('Failed to save social account.');

      await db.insert(auditLogs).values({
        actorUserId: ownerUserId,
        action: 'creator.social_account_saved',
        resourceType: 'social_account',
        resourceId: row.id,
        requestId,
        metadata: { platform: row.platform, provenance: 'self_reported' },
      });

      return mapSocialAccount(row);
    },

    async deleteSocialAccountForOwner(ownerUserId, accountId, requestId) {
      const [profile] = await db
        .select({ id: creatorProfiles.id })
        .from(creatorProfiles)
        .where(eq(creatorProfiles.ownerUserId, ownerUserId))
        .limit(1);
      if (!profile) return false;

      const [deleted] = await db
        .delete(socialAccounts)
        .where(
          and(eq(socialAccounts.id, accountId), eq(socialAccounts.creatorProfileId, profile.id)),
        )
        .returning({ id: socialAccounts.id });
      if (!deleted) return false;

      await db.insert(auditLogs).values({
        actorUserId: ownerUserId,
        action: 'creator.social_account_removed',
        resourceType: 'social_account',
        resourceId: accountId,
        requestId,
      });

      return true;
    },

    async listApprovalRequestsForWorkspace(workspaceId) {
      const rows = await db
        .select()
        .from(approvalRequests)
        .where(eq(approvalRequests.workspaceId, workspaceId));
      return rows.map(mapApproval);
    },

    async createApprovalRequest(workspaceId, requestedByUserId, input) {
      const [row] = await db
        .insert(approvalRequests)
        .values({
          workspaceId,
          requestedByUserId,
          agentRole: input.agentRole,
          actionType: input.actionType,
          status: 'pending',
          summary: input.summary,
          payloadPreview: input.payloadPreview,
          estimatedCostPaise: input.estimatedCostPaise ?? null,
        })
        .returning();
      if (!row) throw new Error('Failed to insert approval request.');
      return mapApproval(row);
    },
  };
}

const unconfiguredError = (): Promise<never> =>
  Promise.reject(new Error('DATABASE_NOT_CONFIGURED'));

export const unconfiguredRepository: AppRepository = {
  isConfigured: false,
  writeAuditLog: () => Promise.resolve(),
  findUserByEmail: () => Promise.resolve(null),
  findUserById: () => Promise.resolve(null),
  createUserWithSession: unconfiguredError,
  createSession: unconfiguredError,
  listActiveSessionsForUser: () => Promise.resolve([]),
  revokeSession: () => Promise.resolve(false),
  revokeAllSessionsForUser: () => Promise.resolve(),
  createPasswordResetToken: unconfiguredError,
  consumePasswordResetTokenAndUpdatePassword: unconfiguredError,
  updatePasswordAndRevokeOthers: unconfiguredError,
  listBrandIdsForUser: () => Promise.resolve([]),
  listBrandsForActor: () => Promise.resolve([]),
  getBrandById: () => Promise.resolve(null),
  createBrand: unconfiguredError,
  updateBrand: unconfiguredError,
  listBrandMembers: () => Promise.resolve([]),
  addBrandMemberByEmail: unconfiguredError,
  removeBrandMember: unconfiguredError,
  listCampaignsByBrand: () => Promise.resolve([]),
  getCampaignById: () => Promise.resolve(null),
  createCampaign: unconfiguredError,
  updateCampaign: unconfiguredError,
  listPublicCreators: () => Promise.resolve([]),
  getCreatorByOwner: () => Promise.resolve(null),
  getCreatorById: () => Promise.resolve(null),
  upsertCreatorForOwner: unconfiguredError,
  upsertSocialAccountForOwner: unconfiguredError,
  deleteSocialAccountForOwner: unconfiguredError,
  listApprovalRequestsForWorkspace: () => Promise.resolve([]),
  createApprovalRequest: unconfiguredError,
};
