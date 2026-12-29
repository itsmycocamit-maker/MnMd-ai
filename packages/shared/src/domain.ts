import { z } from 'zod';
import { supportedCurrencySchema } from './currency.js';
import { campaignStatusSchema, socialPlatformSchema, supportedLocaleSchema } from './constants.js';
import { dataProvenanceSchema } from './provenance.js';
import { userRoleSchema } from './roles.js';

export const uuidSchema = z.string().uuid();

const isoDateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must use YYYY-MM-DD format')
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
  }, 'Invalid calendar date');

const optionalTrimmedString = (maxLen: number) =>
  z
    .string()
    .trim()
    .max(maxLen)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined));

const optionalUrlSchema = z
  .string()
  .trim()
  .max(300)
  .optional()
  .transform((v) => (v && v.length > 0 ? v : undefined))
  .refine(
    (v) => v === undefined || /^https?:\/\/.+/.test(v),
    'Website URL must start with http:// or https://',
  );

const optionalEmailSchema = z
  .string()
  .trim()
  .max(180)
  .optional()
  .transform((v) => (v && v.length > 0 ? v : undefined))
  .refine(
    (v) => v === undefined || z.string().email().safeParse(v).success,
    'Please provide a valid email address',
  );

const optionalPhoneSchema = z
  .string()
  .trim()
  .max(30)
  .optional()
  .transform((v) => (v && v.length > 0 ? v : undefined))
  .refine(
    (v) => v === undefined || /^[+0-9()\-\s]{7,25}$/.test(v),
    'Please provide a valid phone number',
  );

// =============================================================================
// Auth & Sessions
// =============================================================================

export const passwordPolicySchema = z
  .string()
  .min(12, 'Password must be at least 12 characters long.')
  .max(128, 'Password must not exceed 128 characters.')
  .refine((v) => /[a-z]/.test(v), 'Password must contain at least one lowercase letter.')
  .refine((v) => /[A-Z]/.test(v), 'Password must contain at least one uppercase letter.')
  .refine((v) => /[0-9]/.test(v), 'Password must contain at least one number.');

export const selfSignupRoleSchema = z.enum(['brand_owner', 'creator']);
export type SelfSignupRole = z.infer<typeof selfSignupRoleSchema>;

export const registerSchema = z
  .object({
    email: z.string().trim().email().max(180),
    password: passwordPolicySchema,
    displayName: z.string().trim().min(2).max(120),
    role: selfSignupRoleSchema,
    locale: supportedLocaleSchema.default('en-IN'),
  })
  .strict();

export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z
  .object({
    email: z.string().trim().email().max(180),
    password: z.string().min(1).max(128),
  })
  .strict();

export type LoginInput = z.infer<typeof loginSchema>;

export const requestPasswordResetSchema = z
  .object({
    email: z.string().trim().email().max(180),
  })
  .strict();

export type RequestPasswordResetInput = z.infer<typeof requestPasswordResetSchema>;

export const confirmPasswordResetSchema = z
  .object({
    token: z.string().trim().min(20).max(200),
    newPassword: passwordPolicySchema,
  })
  .strict();

export type ConfirmPasswordResetInput = z.infer<typeof confirmPasswordResetSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1).max(128),
    newPassword: passwordPolicySchema,
  })
  .strict();

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export const userSummarySchema = z.object({
  id: uuidSchema,
  email: z.string().email(),
  displayName: z.string().min(1).max(120),
  role: userRoleSchema,
  locale: supportedLocaleSchema,
  createdAt: z.string().datetime(),
});

export type UserSummary = z.infer<typeof userSummarySchema>;

export const sessionSummarySchema = z.object({
  id: uuidSchema,
  userAgent: z.string().nullable(),
  createdAt: z.string().datetime(),
  lastSeenAt: z.string().datetime().nullable(),
  expiresAt: z.string().datetime(),
  isCurrent: z.boolean(),
});

export type SessionSummary = z.infer<typeof sessionSummarySchema>;

// =============================================================================
// Module A: Brands & Team Membership
// =============================================================================

export const createBrandSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    category: z.string().trim().min(2).max(80),
    websiteUrl: optionalUrlSchema,
    description: optionalTrimmedString(1000),
    location: optionalTrimmedString(160),
    contactEmail: optionalEmailSchema,
    contactPhone: optionalPhoneSchema,
    countryCode: z.string().trim().length(2).default('IN'),
    defaultCurrency: supportedCurrencySchema.default('INR'),
  })
  .strict();

export type CreateBrandInput = z.infer<typeof createBrandSchema>;

export const updateBrandSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    category: z.string().trim().min(2).max(80).optional(),
    websiteUrl: z
      .string()
      .trim()
      .max(300)
      .nullable()
      .optional()
      .transform((v) => (v === '' ? null : v))
      .refine(
        (v) => v === undefined || v === null || /^https?:\/\/.+/.test(v),
        'Website URL must start with http:// or https://',
      ),
    description: z
      .string()
      .trim()
      .max(1000)
      .nullable()
      .optional()
      .transform((v) => (v === '' ? null : v)),
    location: z
      .string()
      .trim()
      .max(160)
      .nullable()
      .optional()
      .transform((v) => (v === '' ? null : v)),
    contactEmail: z
      .string()
      .trim()
      .max(180)
      .nullable()
      .optional()
      .transform((v) => (v === '' ? null : v))
      .refine(
        (v) => v === undefined || v === null || z.string().email().safeParse(v).success,
        'Please provide a valid email address',
      ),
    contactPhone: z
      .string()
      .trim()
      .max(30)
      .nullable()
      .optional()
      .transform((v) => (v === '' ? null : v))
      .refine(
        (v) => v === undefined || v === null || /^[+0-9()\-\s]{7,25}$/.test(v),
        'Please provide a valid phone number',
      ),
    countryCode: z.string().trim().length(2).optional(),
    defaultCurrency: supportedCurrencySchema.optional(),
  })
  .strict();

export type UpdateBrandInput = z.infer<typeof updateBrandSchema>;

export const brandProfileSchema = z.object({
  id: uuidSchema,
  ownerUserId: uuidSchema,
  name: z.string(),
  category: z.string(),
  websiteUrl: z.string().nullable(),
  description: z.string().nullable(),
  location: z.string().nullable(),
  contactEmail: z.string().nullable(),
  contactPhone: z.string().nullable(),
  countryCode: z.string(),
  defaultCurrency: supportedCurrencySchema,
  provenance: dataProvenanceSchema,
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type BrandProfile = z.infer<typeof brandProfileSchema>;

export const addBrandMemberSchema = z
  .object({
    email: z.string().trim().email().max(180),
  })
  .strict();

export type AddBrandMemberInput = z.infer<typeof addBrandMemberSchema>;

export const brandMemberSummarySchema = z.object({
  userId: uuidSchema,
  email: z.string().email(),
  displayName: z.string(),
  memberRole: z.enum(['owner', 'member']),
  createdAt: z.string().datetime(),
});

export type BrandMemberSummary = z.infer<typeof brandMemberSummarySchema>;

// =============================================================================
// Campaigns (INR integer paise storage)
// =============================================================================

const campaignBaseObject = z.object({
  title: z.string().trim().min(3).max(160),
  description: optionalTrimmedString(2000),
  objective: z.string().trim().min(5).max(500),
  targetAudience: optionalTrimmedString(500),
  creatorNiches: z.array(z.string().trim().min(2).max(60)).max(10).default([]),
  budgetPaise: z.number().int().min(0).max(100_000_000_000),
  currency: supportedCurrencySchema.default('INR'),
  targetPlatforms: z.array(socialPlatformSchema).min(1).max(6),
  targetStates: z.array(z.string().trim().min(2).max(80)).max(36).default([]),
  startDate: isoDateStringSchema.optional(),
  endDate: isoDateStringSchema.optional(),
  requiresHumanApproval: z.boolean().default(true),
});

export const createCampaignSchema = campaignBaseObject
  .strict()
  .refine((data) => !data.startDate || !data.endDate || data.endDate >= data.startDate, {
    message: 'End date must be on or after start date.',
    path: ['endDate'],
  });

export type CreateCampaignInput = z.infer<typeof createCampaignSchema>;

export const updateCampaignSchema = z
  .object({
    title: z.string().trim().min(3).max(160).optional(),
    description: z
      .string()
      .trim()
      .max(2000)
      .nullable()
      .optional()
      .transform((v) => (v === '' ? null : v)),
    objective: z.string().trim().min(5).max(500).optional(),
    targetAudience: z
      .string()
      .trim()
      .max(500)
      .nullable()
      .optional()
      .transform((v) => (v === '' ? null : v)),
    creatorNiches: z.array(z.string().trim().min(2).max(60)).max(10).optional(),
    budgetPaise: z.number().int().min(0).max(100_000_000_000).optional(),
    currency: supportedCurrencySchema.optional(),
    targetPlatforms: z.array(socialPlatformSchema).min(1).max(6).optional(),
    targetStates: z.array(z.string().trim().min(2).max(80)).max(36).optional(),
    startDate: isoDateStringSchema.nullable().optional(),
    endDate: isoDateStringSchema.nullable().optional(),
    status: z
      .enum(['draft', 'pending_approval', 'active', 'paused', 'completed', 'archived'])
      .optional(),
  })
  .strict()
  .refine((data) => !data.startDate || !data.endDate || data.endDate >= data.startDate, {
    message: 'End date must be on or after start date.',
    path: ['endDate'],
  });

export type UpdateCampaignInput = z.infer<typeof updateCampaignSchema>;

export const campaignSummarySchema = z.object({
  id: uuidSchema,
  brandId: uuidSchema,
  title: z.string(),
  description: z.string().nullable(),
  objective: z.string(),
  targetAudience: z.string().nullable(),
  creatorNiches: z.array(z.string()),
  status: campaignStatusSchema,
  budgetPaise: z.number().int().nonnegative(),
  currency: supportedCurrencySchema,
  targetPlatforms: z.array(socialPlatformSchema),
  targetStates: z.array(z.string()),
  startDate: z.string().nullable(),
  endDate: z.string().nullable(),
  provenance: dataProvenanceSchema,
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type CampaignSummary = z.infer<typeof campaignSummarySchema>;

// =============================================================================
// Module B: Creators & Self-Reported Social Accounts
// =============================================================================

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
    contentCategories: z.array(z.string().trim().min(2).max(60)).max(10).default([]),
    primaryLanguage: z.string().trim().min(2).max(40).default('English'),
    city: optionalTrimmedString(80),
    bio: optionalTrimmedString(800),
    audienceSizeSelfReported: z.number().int().min(0).max(500_000_000).nullable().optional(),
    audienceRegionSelfReported: optionalTrimmedString(160),
    contactEmail: optionalEmailSchema,
    contactPhone: optionalPhoneSchema,
    baseRatePaise: z.number().int().min(0).max(10_000_000_000).nullable().optional(),
  })
  .strict();

export type UpsertCreatorProfileInput = z.infer<typeof upsertCreatorProfileSchema>;

export const upsertSocialAccountSchema = z
  .object({
    platform: socialPlatformSchema,
    username: z
      .string()
      .trim()
      .min(2)
      .max(100)
      .regex(
        /^@?[a-zA-Z0-9._-]+$/,
        'Account username may only contain letters, numbers, dots, underscores, and hyphens',
      ),
    followerCountSelfReported: z.number().int().min(0).max(500_000_000).nullable().optional(),
  })
  .strict();

export type UpsertSocialAccountInput = z.infer<typeof upsertSocialAccountSchema>;

export const socialAccountSummarySchema = z.object({
  id: uuidSchema,
  platform: socialPlatformSchema,
  username: z.string(),
  followerCount: z.number().int().nonnegative().nullable(),
  followerProvenance: dataProvenanceSchema,
  isAuthorizedOAuth: z.boolean(),
  lastSyncedAt: z.string().datetime().nullable(),
  createdAt: z.string().datetime(),
});

export type SocialAccountSummary = z.infer<typeof socialAccountSummarySchema>;

/**
 * Public-safe creator projection. Never includes private contact details,
 * phone number, base rate, owner user ID, or earnings totals.
 */
export const creatorPublicProfileSchema = z.object({
  id: uuidSchema,
  handle: z.string(),
  displayName: z.string(),
  niches: z.array(z.string()),
  contentCategories: z.array(z.string()),
  primaryLanguage: z.string(),
  city: z.string().nullable(),
  bio: z.string().nullable(),
  audienceSizeSelfReported: z.number().int().nonnegative().nullable(),
  audienceRegionSelfReported: z.string().nullable(),
  audienceProvenance: dataProvenanceSchema,
  socialAccounts: z.array(socialAccountSummarySchema).default([]),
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
  contactPhone: z.string().nullable(),
  baseRatePaise: z.number().int().nonnegative().nullable(),
  totalVerifiedEarningsPaise: z.number().int().nonnegative(),
  earningsProvenance: dataProvenanceSchema,
  updatedAt: z.string().datetime(),
});

export type CreatorPrivateProfile = z.infer<typeof creatorPrivateProfileSchema>;

// =============================================================================
// Health & Platform Meta
// =============================================================================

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
