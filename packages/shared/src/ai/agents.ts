import { z } from 'zod';

/**
 * The 7-agent architecture for INFLUENCE AI:
 * 1 central orchestrator + 6 specialist marketing agents.
 */
export const AGENT_ROLES = [
  'orchestrator',
  'brand_strategist',
  'influencer_researcher',
  'campaign_strategist',
  'content_strategist',
  'outreach_assistant',
  'performance_analyst',
] as const;

export type AgentRole = (typeof AGENT_ROLES)[number];
export const agentRoleSchema = z.enum(AGENT_ROLES);

export const DATA_SENSITIVITY_LEVELS = [
  'public',
  'internal',
  'confidential_business',
  'personal_data',
] as const;

export type DataSensitivity = (typeof DATA_SENSITIVITY_LEVELS)[number];
export const dataSensitivitySchema = z.enum(DATA_SENSITIVITY_LEVELS);

export interface AgentDescriptor {
  readonly role: AgentRole;
  readonly name: string;
  readonly purpose: string;
  readonly allowedDataSensitivity: readonly DataSensitivity[];
  readonly defaultApprovalRequired: boolean;
  readonly status: 'architecture_ready' | 'mock_only' | 'planned';
}

export const AGENT_CATALOG: readonly AgentDescriptor[] = [
  {
    role: 'orchestrator',
    name: 'Central AI Orchestrator',
    purpose:
      'Coordinates specialist agents, enforces shared context boundaries, tracks run history, and routes consequential actions to human approval.',
    allowedDataSensitivity: ['public', 'internal'],
    defaultApprovalRequired: true,
    status: 'architecture_ready',
  },
  {
    role: 'brand_strategist',
    name: 'Brand Strategist',
    purpose:
      'Structures brand positioning, product propositions, ICPs, and INR campaign objectives from verified inputs.',
    allowedDataSensitivity: ['public', 'internal'],
    defaultApprovalRequired: false,
    status: 'architecture_ready',
  },
  {
    role: 'influencer_researcher',
    name: 'Influencer Researcher & Evaluator',
    purpose:
      'Shortlists and evaluates creators using authorised data sources while labelling provenance (demo, self-reported, verified, live).',
    allowedDataSensitivity: ['public', 'internal'],
    defaultApprovalRequired: false,
    status: 'architecture_ready',
  },
  {
    role: 'campaign_strategist',
    name: 'Campaign Strategist',
    purpose:
      'Plans deliverables, timelines, INR budget splits, and milestone checkpoints without committing spend.',
    allowedDataSensitivity: ['public', 'internal'],
    defaultApprovalRequired: true,
    status: 'architecture_ready',
  },
  {
    role: 'content_strategist',
    name: 'Content Strategist',
    purpose:
      'Drafts briefs, scripts, hooks, and EN/Hinglish creative angles plus mandatory AI/sponsorship disclosures.',
    allowedDataSensitivity: ['public', 'internal'],
    defaultApprovalRequired: true,
    status: 'architecture_ready',
  },
  {
    role: 'outreach_assistant',
    name: 'Outreach & Workflow Assistant',
    purpose:
      'Prepares creator outreach drafts and follow-up tasks. Never sends external messages without explicit human approval.',
    allowedDataSensitivity: ['public', 'internal'],
    defaultApprovalRequired: true,
    status: 'architecture_ready',
  },
  {
    role: 'performance_analyst',
    name: 'Performance Analyst',
    purpose:
      'Summarises campaign KPIs, INR cost efficiency, and learnings while strictly distinguishing verified vs demo data.',
    allowedDataSensitivity: ['public', 'internal'],
    defaultApprovalRequired: false,
    status: 'architecture_ready',
  },
];

export const agentExecutionStatusSchema = z.enum([
  'queued',
  'running',
  'awaiting_approval',
  'completed',
  'failed',
  'blocked_privacy',
  'cancelled',
]);

export type AgentExecutionStatus = z.infer<typeof agentExecutionStatusSchema>;

export interface AgentContext {
  readonly runId: string;
  readonly correlationId: string;
  readonly actorUserId: string;
  readonly workspaceType: 'brand' | 'creator' | 'admin';
  readonly workspaceId: string;
  readonly maxSensitivity: DataSensitivity;
  readonly provenanceMode: 'demo' | 'mixed' | 'verified_only';
}

export interface AgentExecutionRecord {
  readonly id: string;
  readonly agentRole: AgentRole;
  readonly status: AgentExecutionStatus;
  readonly workspaceId: string;
  readonly actorUserId: string;
  readonly providerMode: 'mock' | 'disabled' | 'live';
  readonly inputSummary: string;
  readonly outputSummary: string | null;
  readonly approvalRequestId: string | null;
  readonly startedAt: string;
  readonly finishedAt: string | null;
}
