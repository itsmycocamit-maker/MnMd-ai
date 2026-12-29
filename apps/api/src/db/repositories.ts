import type {
  ApprovalRequest,
  BrandProfile,
  CampaignSummary,
  CreateApprovalRequestInput,
  CreateBrandInput,
  CreateCampaignInput,
  CreatorPrivateProfile,
  CreatorPublicProfile,
  UpsertCreatorProfileInput,
} from '@influence-ai/shared';
import { and, eq, inArray, or } from 'drizzle-orm';
import type { AppDatabase } from './client.js';
import { approvalRequests, brands, campaigns, creatorProfiles } from './schema.js';

export interface AppRepository {
  readonly isConfigured: boolean;
  listBrandsForActor(
    userId: string,
    memberBrandIds: readonly string[],
    isAdmin: boolean,
  ): Promise<readonly BrandProfile[]>;
  getBrandById(brandId: string): Promise<BrandProfile | null>;
  createBrand(ownerUserId: string, input: CreateBrandInput): Promise<BrandProfile>;
  listCampaignsByBrand(brandId: string): Promise<readonly CampaignSummary[]>;
  createCampaign(
    brandId: string,
    createdByUserId: string,
    input: CreateCampaignInput,
  ): Promise<CampaignSummary>;
  getCreatorByOwner(ownerUserId: string): Promise<CreatorPrivateProfile | null>;
  getCreatorById(creatorId: string): Promise<CreatorPrivateProfile | null>;
  upsertCreatorForOwner(
    ownerUserId: string,
    input: UpsertCreatorProfileInput,
  ): Promise<CreatorPrivateProfile>;
  listApprovalRequestsForWorkspace(workspaceId: string): Promise<readonly ApprovalRequest[]>;
  createApprovalRequest(
    workspaceId: string,
    requestedByUserId: string,
    input: CreateApprovalRequestInput,
  ): Promise<ApprovalRequest>;
}

export function toPublicCreatorProfile(creator: CreatorPrivateProfile): CreatorPublicProfile {
  return {
    id: creator.id,
    handle: creator.handle,
    displayName: creator.displayName,
    niches: creator.niches,
    primaryLanguage: creator.primaryLanguage,
    city: creator.city,
    bio: creator.bio,
    provenance: creator.provenance,
    verificationStatus: creator.verificationStatus,
    createdAt: creator.createdAt,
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
    objective: row.objective,
    status: row.status,
    budgetPaise: row.budgetPaise,
    currency: row.currency as 'INR' | 'USD',
    targetPlatforms: row.targetPlatforms as CampaignSummary['targetPlatforms'],
    targetStates: row.targetStates,
    provenance: row.provenance,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function mapCreator(row: typeof creatorProfiles.$inferSelect): CreatorPrivateProfile {
  return {
    id: row.id,
    ownerUserId: row.ownerUserId,
    handle: row.handle,
    displayName: row.displayName,
    niches: row.niches,
    primaryLanguage: row.primaryLanguage,
    city: row.city,
    bio: row.bio,
    contactEmail: row.contactEmail,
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
  return {
    isConfigured: true,
    async listBrandsForActor(userId, memberBrandIds, isAdmin) {
      if (isAdmin) {
        const rows = await db.select().from(brands);
        return rows.map(mapBrand);
      }
      const condition =
        memberBrandIds.length > 0
          ? or(eq(brands.ownerUserId, userId), inArray(brands.id, [...memberBrandIds]))
          : eq(brands.ownerUserId, userId);
      const rows = await db.select().from(brands).where(condition);
      return rows.map(mapBrand);
    },
    async getBrandById(brandId) {
      const [row] = await db.select().from(brands).where(eq(brands.id, brandId)).limit(1);
      return row ? mapBrand(row) : null;
    },
    async createBrand(ownerUserId, input) {
      const [row] = await db
        .insert(brands)
        .values({
          ownerUserId,
          name: input.name,
          category: input.category,
          websiteUrl: input.websiteUrl ?? null,
          description: input.description ?? null,
          countryCode: input.countryCode,
          defaultCurrency: input.defaultCurrency,
          provenance: 'self_reported',
        })
        .returning();
      if (!row) throw new Error('Failed to insert brand record.');
      return mapBrand(row);
    },
    async listCampaignsByBrand(brandId) {
      const rows = await db.select().from(campaigns).where(eq(campaigns.brandId, brandId));
      return rows.map(mapCampaign);
    },
    async createCampaign(brandId, createdByUserId, input) {
      const [row] = await db
        .insert(campaigns)
        .values({
          brandId,
          createdByUserId,
          title: input.title,
          objective: input.objective,
          budgetPaise: input.budgetPaise,
          currency: input.currency,
          targetPlatforms: input.targetPlatforms,
          targetStates: input.targetStates,
          requiresHumanApproval: input.requiresHumanApproval,
          status: input.requiresHumanApproval ? 'pending_approval' : 'draft',
          provenance: 'self_reported',
        })
        .returning();
      if (!row) throw new Error('Failed to insert campaign record.');
      return mapCampaign(row);
    },
    async getCreatorByOwner(ownerUserId) {
      const [row] = await db
        .select()
        .from(creatorProfiles)
        .where(eq(creatorProfiles.ownerUserId, ownerUserId))
        .limit(1);
      return row ? mapCreator(row) : null;
    },
    async getCreatorById(creatorId) {
      const [row] = await db
        .select()
        .from(creatorProfiles)
        .where(eq(creatorProfiles.id, creatorId))
        .limit(1);
      return row ? mapCreator(row) : null;
    },
    async upsertCreatorForOwner(ownerUserId, input) {
      const existing = await db
        .select()
        .from(creatorProfiles)
        .where(and(eq(creatorProfiles.ownerUserId, ownerUserId)))
        .limit(1);
      if (existing[0]) {
        const [updated] = await db
          .update(creatorProfiles)
          .set({
            handle: input.handle,
            displayName: input.displayName,
            niches: input.niches,
            primaryLanguage: input.primaryLanguage,
            city: input.city ?? null,
            bio: input.bio ?? null,
            contactEmail: input.contactEmail ?? null,
            baseRatePaise: input.baseRatePaise ?? null,
            updatedAt: new Date(),
          })
          .where(eq(creatorProfiles.ownerUserId, ownerUserId))
          .returning();
        if (!updated) throw new Error('Failed to update creator profile.');
        return mapCreator(updated);
      }
      const [inserted] = await db
        .insert(creatorProfiles)
        .values({
          ownerUserId,
          handle: input.handle,
          displayName: input.displayName,
          niches: input.niches,
          primaryLanguage: input.primaryLanguage,
          city: input.city ?? null,
          bio: input.bio ?? null,
          contactEmail: input.contactEmail ?? null,
          baseRatePaise: input.baseRatePaise ?? null,
          provenance: 'self_reported',
        })
        .returning();
      if (!inserted) throw new Error('Failed to insert creator profile.');
      return mapCreator(inserted);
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

/**
 * Explicitly unconfigured repository used when DATABASE_URL is absent.
 * Never returns fabricated records; protected data operations fail cleanly with 503.
 */
export const unconfiguredRepository: AppRepository = {
  isConfigured: false,
  listBrandsForActor: () => Promise.resolve([]),
  getBrandById: () => Promise.resolve(null),
  createBrand: () => Promise.reject(new Error('DATABASE_NOT_CONFIGURED')),
  listCampaignsByBrand: () => Promise.resolve([]),
  createCampaign: () => Promise.reject(new Error('DATABASE_NOT_CONFIGURED')),
  getCreatorByOwner: () => Promise.resolve(null),
  getCreatorById: () => Promise.resolve(null),
  upsertCreatorForOwner: () => Promise.reject(new Error('DATABASE_NOT_CONFIGURED')),
  listApprovalRequestsForWorkspace: () => Promise.resolve([]),
  createApprovalRequest: () => Promise.reject(new Error('DATABASE_NOT_CONFIGURED')),
};
