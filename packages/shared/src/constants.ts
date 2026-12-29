import { z } from 'zod';

export const SUPPORTED_LOCALES = ['en-IN', 'hi-Latn-IN'] as const;
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];
export const supportedLocaleSchema = z.enum(SUPPORTED_LOCALES);

export const PLATFORM_MODULES = ['brands', 'creators', 'agents', 'studio', 'admin'] as const;

export type PlatformModule = (typeof PLATFORM_MODULES)[number];

export const SOCIAL_PLATFORMS = [
  'instagram',
  'youtube',
  'x',
  'linkedin',
  'moj',
  'sharechat',
] as const;

export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];
export const socialPlatformSchema = z.enum(SOCIAL_PLATFORMS);

export const CAMPAIGN_STATUSES = [
  'draft',
  'pending_approval',
  'active',
  'paused',
  'completed',
  'archived',
] as const;

export type CampaignStatus = (typeof CAMPAIGN_STATUSES)[number];
export const campaignStatusSchema = z.enum(CAMPAIGN_STATUSES);

export const MODULE_CATALOG = [
  {
    id: 'brands',
    name: 'Brand Platform',
    shortName: 'Brands',
    phase: 'Foundation',
    summary:
      'Onboarding, business profiles, INR budgets, campaign creation, creator discovery, and ROI analytics.',
  },
  {
    id: 'creators',
    name: 'Creator Platform',
    shortName: 'Creators',
    phase: 'Foundation',
    summary:
      'Creator profiles, authorised social connections, audience analytics, applications, and INR earnings.',
  },
  {
    id: 'agents',
    name: 'AI Marketing Agent',
    shortName: 'AI Agent',
    phase: 'Architecture Ready',
    summary:
      'Central orchestrator with 6 specialist agents, tool registry, run history, and human approval gates.',
  },
  {
    id: 'studio',
    name: 'AI Influencer Studio',
    shortName: 'Studio',
    phase: 'Planned',
    summary:
      'Virtual personas, identity rules, usage licensing, scripts, storyboards, and disclosure compliance. Video deferred.',
  },
  {
    id: 'admin',
    name: 'Admin Platform',
    shortName: 'Admin',
    phase: 'RBAC Guarded',
    summary:
      'User and role management, campaign oversight, moderation queue, subscriptions, and operational controls.',
  },
] as const;
