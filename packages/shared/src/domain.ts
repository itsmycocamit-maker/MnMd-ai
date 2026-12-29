import { z } from 'zod';
import { supportedCurrencySchema } from './currency.js';
import { campaignStatusSchema, socialPlatformSchema, supportedLocaleSchema } from './constants.js';
import { dataProvenanceSchema } from './provenance.js';
import { userRoleSchema } from './roles.js';

export const uuidSchema = z.string().uuid();

export const userSummarySchema = z.object({
  id: uuidSchema,
  email: z.string().email(),
  displayName: z.string().min(1).max(120),
  role: userRoleSchema,
  locale: supportedLocaleSchema,
  createdAt: z.string().datetime(),
});

export type UserSummary = z.infer<typeof userSummarySchema>;

export const createBrandSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    category: z.string().trim().min(2).max(80),
    websiteUrl: z.string().url().max(300).optional(),
    description: z.string().trim().max(1000).optional(),
    countryCode: z.string().length(2).default('IN'),
    defaultCurrency: supportedCurrencySchema.default('INR'),
  })
  .strict();

export type CreateBrandInput = z.infer<typeof createBrandSchema>;

export const brandProfileSchema = z.object({
  id: uuidSchema,
  ownerUserId: uuidSchema,
  name: z.string(),
  category: z.string(),
  websiteUrl: z.string().nullable(),
  description: z.string().nullable(),
  countryCode: z.string(),
  defaultCurrency: supportedCurrencySchema,
  provenance: dataProvenanceSchema,
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type BrandProfile = z.infer<typeof brandProfileSchema>;

export const createCampaignSchema = z
  .object({
    title: z.string().trim().min(3).max(160),
    objective: z.string().trim().min(5).max(500),
    budgetPaise: z.number().int().min(0).max(100_000_000_000),
    currency: supportedCurrencySchema.default('INR'),
    targetPlatforms: z.array(socialPlatformSchema).min(1).max(6),
    targetStates: z.array(z.string().trim().min(2).max(80)).max(36).default([]),
    requiresHumanApproval: z.boolean().default(true),
  })
  .strict();

export type CreateCampaignInput = z.infer<typeof createCampaignSchema>;

export const campaignSummarySchema = z.object({
  id: uuidSchema,
  brandId: uuidSchema,
  title: z.string(),
  objective: z.string(),
  status: campaignStatusSchema,
  budgetPaise: z.number().int().nonnegative(),
  currency: supportedCurrencySchema,
  targetPlatforms: z.array(socialPlatformSchema),
  targetStates: z.array(z.string()),
  provenance: dataProvenanceSchema,
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type CampaignSummary = z.infer<typeof campaignSummarySchema>;

export const upsertCreatorProfileSchema = z
  .object({
    handle: z
      .string()
      .trim()
      .min(2)
      .max(60)
      .regex(
        /^[a-zA-Z0-9._-]+$/,
        'Handle may only contain letters, numbers, dots, underscores, and hyphens',
      ),
    displayName: z.string().trim().min(2).max(120),
    niches: z.array(z.string().trim().min(2).max(60)).min(1).max(8),
    primaryLanguage: z.string().trim().min(2).max(40).default('English'),
    city: z.string().trim().max(80).optional(),
    bio: z.string().trim().max(800).optional(),
    contactEmail: z.string().email().max(180).optional(),
    baseRatePaise: z.number().int().min(0).max(10_000_000_000).optional(),
  })
  .strict();

export type UpsertCreatorProfileInput = z.infer<typeof upsertCreatorProfileSchema>;

/**
 * Public-safe creator projection. Never includes private contact details,
 * bank info, or earnings totals.
 */
export const creatorPublicProfileSchema = z.object({
  id: uuidSchema,
  handle: z.string(),
  displayName: z.string(),
  niches: z.array(z.string()),
  primaryLanguage: z.string(),
  city: z.string().nullable(),
  bio: z.string().nullable(),
  provenance: dataProvenanceSchema,
  verificationStatus: z.enum(['unverified', 'pending', 'verified']),
  createdAt: z.string().datetime(),
});

export type CreatorPublicProfile = z.infer<typeof creatorPublicProfileSchema>;

/**
 * Owner-only creator projection including private contact and pricing fields.
 */
export const creatorPrivateProfileSchema = creatorPublicProfileSchema.extend({
  ownerUserId: uuidSchema,
  contactEmail: z.string().email().nullable(),
  baseRatePaise: z.number().int().nonnegative().nullable(),
  totalVerifiedEarningsPaise: z.number().int().nonnegative(),
  earningsProvenance: dataProvenanceSchema,
  updatedAt: z.string().datetime(),
});

export type CreatorPrivateProfile = z.infer<typeof creatorPrivateProfileSchema>;

export const serviceCheckStatusSchema = z.enum([
  'up',
  'down',
  'degraded',
  'not_configured',
  'mock',
]);

export type ServiceCheckStatus = z.infer<typeof serviceCheckStatusSchema>;

export const healthResponseSchema = z.object({
  service: z.string(),
  version: z.string(),
  environment: z.enum(['development', 'test', 'production']),
  status: z.enum(['ok', 'degraded', 'unhealthy']),
  uptimeSeconds: z.number().nonnegative(),
  checkedAt: z.string().datetime(),
  checks: z.object({
    api: z.object({
      status: serviceCheckStatusSchema,
      message: z.string(),
    }),
    database: z.object({
      status: serviceCheckStatusSchema,
      configured: z.boolean(),
      latencyMs: z.number().nonnegative().nullable(),
      message: z.string(),
    }),
    aiGateway: z.object({
      status: serviceCheckStatusSchema,
      mode: z.enum(['mock', 'disabled', 'live']),
      externalCallsEnabled: z.boolean(),
      message: z.string(),
    }),
  }),
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;

export const platformMetaSchema = z.object({
  productName: z.string(),
  version: z.string(),
  apiVersion: z.string(),
  defaultCurrency: supportedCurrencySchema,
  supportedLocales: z.array(supportedLocaleSchema),
  authMode: z.enum(['session_unconfigured', 'session_db']),
  aiMode: z.enum(['mock', 'disabled', 'live']),
  modules: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      shortName: z.string(),
      phase: z.string(),
      summary: z.string(),
    }),
  ),
});

export type PlatformMeta = z.infer<typeof platformMetaSchema>;
