import { z } from 'zod';
import { agentRoleSchema, type AgentRole } from './agents.js';

/**
 * Actions that can NEVER execute autonomously without explicit human approval.
 */
export const CONSEQUENTIAL_ACTION_TYPES = [
  'send_external_message',
  'spend_budget',
  'publish_content',
  'modify_contract',
  'delete_data',
  'change_user_role',
] as const;

export type ConsequentialActionType = (typeof CONSEQUENTIAL_ACTION_TYPES)[number];
export const consequentialActionTypeSchema = z.enum(CONSEQUENTIAL_ACTION_TYPES);

export const APPROVAL_STATUSES = [
  'pending',
  'approved',
  'rejected',
  'expired',
  'cancelled',
] as const;
export type ApprovalStatus = (typeof APPROVAL_STATUSES)[number];
export const approvalStatusSchema = z.enum(APPROVAL_STATUSES);

export const createApprovalRequestSchema = z
  .object({
    agentRole: agentRoleSchema,
    actionType: consequentialActionTypeSchema,
    summary: z.string().trim().min(10).max(500),
    payloadPreview: z.record(z.unknown()),
    estimatedCostPaise: z.number().int().nonnegative().optional(),
  })
  .strict();

export type CreateApprovalRequestInput = z.infer<typeof createApprovalRequestSchema>;

export interface ApprovalRequest {
  readonly id: string;
  readonly workspaceId: string;
  readonly requestedByUserId: string;
  readonly agentRole: AgentRole;
  readonly actionType: ConsequentialActionType;
  readonly status: ApprovalStatus;
  readonly summary: string;
  readonly payloadPreview: Record<string, unknown>;
  readonly estimatedCostPaise: number | null;
  readonly reviewedByUserId: string | null;
  readonly reviewedAt: string | null;
  readonly reviewNote: string | null;
  readonly createdAt: string;
}

export function requiresHumanApproval(actionType: string): boolean {
  return (CONSEQUENTIAL_ACTION_TYPES as readonly string[]).includes(actionType);
}
