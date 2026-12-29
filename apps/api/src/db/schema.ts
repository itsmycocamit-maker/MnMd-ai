import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

export const userRoleEnum = pgEnum('user_role', [
  'brand_owner',
  'brand_member',
  'creator',
  'moderator',
  'admin',
]);

export const dataProvenanceEnum = pgEnum('data_provenance', [
  'demo',
  'self_reported',
  'verified',
  'live',
]);

export const socialPlatformEnum = pgEnum('social_platform', [
  'instagram',
  'youtube',
  'x',
  'linkedin',
  'moj',
  'sharechat',
]);

export const campaignStatusEnum = pgEnum('campaign_status', [
  'draft',
  'pending_approval',
  'active',
  'paused',
  'completed',
  'archived',
]);

export const verificationStatusEnum = pgEnum('verification_status', [
  'unverified',
  'pending',
  'verified',
]);

export const agentRoleEnum = pgEnum('agent_role', [
  'orchestrator',
  'brand_strategist',
  'influencer_researcher',
  'campaign_strategist',
  'content_strategist',
  'outreach_assistant',
  'performance_analyst',
]);

export const agentRunStatusEnum = pgEnum('agent_run_status', [
  'queued',
  'running',
  'awaiting_approval',
  'completed',
  'failed',
  'blocked_privacy',
  'cancelled',
]);

export const approvalStatusEnum = pgEnum('approval_status', [
  'pending',
  'approved',
  'rejected',
  'expired',
  'cancelled',
]);

export const consequentialActionEnum = pgEnum('consequential_action', [
  'send_external_message',
  'spend_budget',
  'publish_content',
  'modify_contract',
  'delete_data',
  'change_user_role',
]);

export const subscriptionStatusEnum = pgEnum('subscription_status', [
  'free',
  'trial',
  'active',
  'past_due',
  'cancelled',
]);

// =============================================================================
// Identity, Sessions & Audit
// =============================================================================

export const users = pgTable(
  'users',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    email: text('email').notNull(),
    passwordHash: text('password_hash').notNull(),
    displayName: text('display_name').notNull(),
    role: userRoleEnum('role').notNull(),
    locale: text('locale').notNull().default('en-IN'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex('users_email_unique_idx').on(table.email)],
);

export const sessions = pgTable(
  'sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull(),
    csrfTokenHash: text('csrf_token_hash'),
    userAgent: text('user_agent'),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('sessions_token_hash_unique_idx').on(table.tokenHash),
    index('sessions_user_id_idx').on(table.userId),
  ],
);

export const passwordResetTokens = pgTable(
  'password_reset_tokens',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    usedAt: timestamp('used_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('password_reset_tokens_hash_idx').on(table.tokenHash),
    index('password_reset_tokens_user_idx').on(table.userId),
  ],
);

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    actorUserId: uuid('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
    action: text('action').notNull(),
    resourceType: text('resource_type').notNull(),
    resourceId: text('resource_id'),
    requestId: text('request_id'),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('audit_logs_actor_idx').on(table.actorUserId),
    index('audit_logs_resource_idx').on(table.resourceType, table.resourceId),
  ],
);

// =============================================================================
// Module A: Brand Platform
// =============================================================================

export const brands = pgTable(
  'brands',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    ownerUserId: uuid('owner_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    name: text('name').notNull(),
    category: text('category').notNull(),
    websiteUrl: text('website_url'),
    description: text('description'),
    location: text('location'),
    contactEmail: text('contact_email'),
    contactPhone: text('contact_phone'),
    countryCode: text('country_code').notNull().default('IN'),
    defaultCurrency: text('default_currency').notNull().default('INR'),
    provenance: dataProvenanceEnum('provenance').notNull().default('self_reported'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('brands_owner_idx').on(table.ownerUserId)],
);

export const brandMembers = pgTable(
  'brand_members',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    brandId: uuid('brand_id')
      .notNull()
      .references(() => brands.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    memberRole: text('member_role').notNull().default('member'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('brand_members_brand_user_idx').on(table.brandId, table.userId),
    index('brand_members_user_idx').on(table.userId),
  ],
);

export const campaigns = pgTable(
  'campaigns',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    brandId: uuid('brand_id')
      .notNull()
      .references(() => brands.id, { onDelete: 'cascade' }),
    createdByUserId: uuid('created_by_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    title: text('title').notNull(),
    description: text('description'),
    objective: text('objective').notNull(),
    targetAudience: text('target_audience'),
    creatorNiches: jsonb('creator_niches').$type<string[]>().notNull().default([]),
    status: campaignStatusEnum('status').notNull().default('draft'),
    budgetPaise: bigint('budget_paise', { mode: 'number' }).notNull().default(0),
    currency: text('currency').notNull().default('INR'),
    targetPlatforms: jsonb('target_platforms').$type<string[]>().notNull().default([]),
    targetStates: jsonb('target_states').$type<string[]>().notNull().default([]),
    startDate: text('start_date'),
    endDate: text('end_date'),
    requiresHumanApproval: boolean('requires_human_approval').notNull().default(true),
    provenance: dataProvenanceEnum('provenance').notNull().default('self_reported'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('campaigns_brand_idx').on(table.brandId),
    index('campaigns_status_idx').on(table.status),
  ],
);

// =============================================================================
// Module B: Creator Platform
// =============================================================================

export const creatorProfiles = pgTable(
  'creator_profiles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    ownerUserId: uuid('owner_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    handle: text('handle').notNull(),
    displayName: text('display_name').notNull(),
    niches: jsonb('niches').$type<string[]>().notNull().default([]),
    contentCategories: jsonb('content_categories').$type<string[]>().notNull().default([]),
    primaryLanguage: text('primary_language').notNull().default('English'),
    city: text('city'),
    bio: text('bio'),
    audienceSizeSelfReported: integer('audience_size_self_reported'),
    audienceRegionSelfReported: text('audience_region_self_reported'),
    audienceProvenance: dataProvenanceEnum('audience_provenance')
      .notNull()
      .default('self_reported'),
    // Private creator fields — NEVER returned in cross-user public projections.
    contactEmail: text('contact_email'),
    contactPhone: text('contact_phone'),
    baseRatePaise: bigint('base_rate_paise', { mode: 'number' }),
    totalVerifiedEarningsPaise: bigint('total_verified_earnings_paise', { mode: 'number' })
      .notNull()
      .default(0),
    earningsProvenance: dataProvenanceEnum('earnings_provenance')
      .notNull()
      .default('self_reported'),
    provenance: dataProvenanceEnum('provenance').notNull().default('self_reported'),
    verificationStatus: verificationStatusEnum('verification_status')
      .notNull()
      .default('unverified'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('creator_profiles_owner_idx').on(table.ownerUserId),
    uniqueIndex('creator_profiles_handle_idx').on(table.handle),
  ],
);

export const socialAccounts = pgTable(
  'social_accounts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    creatorProfileId: uuid('creator_profile_id')
      .notNull()
      .references(() => creatorProfiles.id, { onDelete: 'cascade' }),
    platform: socialPlatformEnum('platform').notNull(),
    externalAccountId: text('external_account_id'),
    username: text('username').notNull(),
    followerCount: integer('follower_count'),
    followerProvenance: dataProvenanceEnum('follower_provenance')
      .notNull()
      .default('self_reported'),
    isAuthorizedOAuth: boolean('is_authorized_oauth').notNull().default(false),
    lastSyncedAt: timestamp('last_synced_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('social_accounts_creator_platform_idx').on(table.creatorProfileId, table.platform),
  ],
);

export const campaignApplications = pgTable(
  'campaign_applications',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    campaignId: uuid('campaign_id')
      .notNull()
      .references(() => campaigns.id, { onDelete: 'cascade' }),
    creatorProfileId: uuid('creator_profile_id')
      .notNull()
      .references(() => creatorProfiles.id, { onDelete: 'cascade' }),
    proposedFeePaise: bigint('proposed_fee_paise', { mode: 'number' }).notNull().default(0),
    currency: text('currency').notNull().default('INR'),
    pitch: text('pitch').notNull(),
    status: text('status').notNull().default('submitted'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('campaign_apps_campaign_creator_idx').on(table.campaignId, table.creatorProfileId),
  ],
);

// =============================================================================
// Module C: AI Marketing Agent & Approval Workflows
// =============================================================================

export const aiAgentRuns = pgTable(
  'ai_agent_runs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceType: text('workspace_type').notNull(),
    workspaceId: uuid('workspace_id').notNull(),
    actorUserId: uuid('actor_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    agentRole: agentRoleEnum('agent_role').notNull(),
    status: agentRunStatusEnum('status').notNull().default('queued'),
    providerMode: text('provider_mode').notNull().default('mock'),
    dataProvenance: dataProvenanceEnum('data_provenance').notNull().default('demo'),
    inputSummary: text('input_summary').notNull(),
    outputSummary: text('output_summary'),
    startedAt: timestamp('started_at', { withTimezone: true }).defaultNow().notNull(),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
  },
  (table) => [index('ai_agent_runs_workspace_idx').on(table.workspaceId)],
);

export const aiToolInvocations = pgTable(
  'ai_tool_invocations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    runId: uuid('run_id')
      .notNull()
      .references(() => aiAgentRuns.id, { onDelete: 'cascade' }),
    toolName: text('tool_name').notNull(),
    riskLevel: text('risk_level').notNull(),
    status: text('status').notNull(),
    requestedAt: timestamp('requested_at', { withTimezone: true }).defaultNow().notNull(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
  },
  (table) => [index('ai_tool_invocations_run_idx').on(table.runId)],
);

export const approvalRequests = pgTable(
  'approval_requests',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id').notNull(),
    requestedByUserId: uuid('requested_by_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    agentRole: agentRoleEnum('agent_role').notNull(),
    actionType: consequentialActionEnum('action_type').notNull(),
    status: approvalStatusEnum('status').notNull().default('pending'),
    summary: text('summary').notNull(),
    payloadPreview: jsonb('payload_preview').$type<Record<string, unknown>>().notNull().default({}),
    estimatedCostPaise: bigint('estimated_cost_paise', { mode: 'number' }),
    reviewedByUserId: uuid('reviewed_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    reviewNote: text('review_note'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('approval_requests_workspace_idx').on(table.workspaceId),
    index('approval_requests_status_idx').on(table.status),
  ],
);

export const aiConversations = pgTable(
  'ai_conversations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    brandId: uuid('brand_id')
      .notNull()
      .references(() => brands.id, { onDelete: 'cascade' }),
    createdByUserId: uuid('created_by_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    title: text('title').notNull(),
    primaryAgentRole: agentRoleEnum('primary_agent_role').notNull().default('orchestrator'),
    status: text('status').notNull().default('active'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('ai_conversations_brand_idx').on(table.brandId)],
);

export const aiStrategies = pgTable(
  'ai_strategies',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    brandId: uuid('brand_id')
      .notNull()
      .references(() => brands.id, { onDelete: 'cascade' }),
    conversationId: uuid('conversation_id').references(() => aiConversations.id, {
      onDelete: 'set null',
    }),
    createdByUserId: uuid('created_by_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    title: text('title').notNull(),
    summary: text('summary').notNull(),
    structuredPlan: jsonb('structured_plan').$type<Record<string, unknown>>().notNull(),
    providerMode: text('provider_mode').notNull().default('mock'),
    providerId: text('provider_id').notNull().default('mock-deterministic-local'),
    modelId: text('model_id'),
    provenance: dataProvenanceEnum('provenance').notNull().default('demo'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('ai_strategies_brand_idx').on(table.brandId)],
);

export const aiMessages = pgTable(
  'ai_messages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => aiConversations.id, { onDelete: 'cascade' }),
    brandId: uuid('brand_id')
      .notNull()
      .references(() => brands.id, { onDelete: 'cascade' }),
    senderRole: text('sender_role').notNull(),
    agentRole: agentRoleEnum('agent_role'),
    content: text('content').notNull(),
    providerMode: text('provider_mode').notNull().default('mock'),
    providerId: text('provider_id').notNull().default('mock-deterministic-local'),
    modelId: text('model_id'),
    provenance: dataProvenanceEnum('provenance').notNull().default('demo'),
    runId: uuid('run_id').references(() => aiAgentRuns.id, { onDelete: 'set null' }),
    strategyId: uuid('strategy_id').references(() => aiStrategies.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('ai_messages_conversation_idx').on(table.conversationId),
    index('ai_messages_brand_idx').on(table.brandId),
  ],
);

// =============================================================================
// Module D: AI Influencer Studio (static concepts & disclosures; video deferred)
// =============================================================================

export const virtualPersonas = pgTable(
  'virtual_personas',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    brandId: uuid('brand_id')
      .notNull()
      .references(() => brands.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    identityGuide: text('identity_guide').notNull(),
    licensingTerms: text('licensing_terms').notNull(),
    aiDisclosureText: text('ai_disclosure_text')
      .notNull()
      .default('Created with AI assistance for brand illustration.'),
    isActive: boolean('is_active').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('virtual_personas_brand_idx').on(table.brandId)],
);

// =============================================================================
// Module E: Admin & Subscriptions
// =============================================================================

export const subscriptions = pgTable(
  'subscriptions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    brandId: uuid('brand_id')
      .notNull()
      .references(() => brands.id, { onDelete: 'cascade' }),
    planCode: text('plan_code').notNull().default('free_foundation'),
    status: subscriptionStatusEnum('status').notNull().default('free'),
    pricePaiseMonthly: bigint('price_paise_monthly', { mode: 'number' }).notNull().default(0),
    currency: text('currency').notNull().default('INR'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex('subscriptions_brand_idx').on(table.brandId)],
);
