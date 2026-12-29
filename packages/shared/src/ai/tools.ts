import { z } from 'zod';
import { dataSensitivitySchema, type DataSensitivity } from './agents.js';

export const TOOL_RISK_LEVELS = ['read_only', 'draft_write', 'consequential'] as const;
export type ToolRiskLevel = (typeof TOOL_RISK_LEVELS)[number];

export interface ToolDefinition<TInput = unknown, TOutput = unknown> {
  readonly name: string;
  readonly description: string;
  readonly riskLevel: ToolRiskLevel;
  readonly requiresHumanApproval: boolean;
  readonly maxSensitivity: DataSensitivity;
  readonly inputSchema: z.ZodType<TInput>;
  readonly execute: (input: TInput) => Promise<TOutput>;
}

export interface ToolInvocationRecord {
  readonly id: string;
  readonly runId: string;
  readonly toolName: string;
  readonly riskLevel: ToolRiskLevel;
  readonly status: 'executed' | 'awaiting_approval' | 'denied' | 'failed';
  readonly requestedAt: string;
  readonly completedAt: string | null;
}

export const toolMetadataSchema = z.object({
  name: z.string().min(2).max(100),
  description: z.string().min(5).max(400),
  riskLevel: z.enum(TOOL_RISK_LEVELS),
  requiresHumanApproval: z.boolean(),
  maxSensitivity: dataSensitivitySchema,
});

/**
 * Minimal in-process registry ensuring every AI tool declares risk level,
 * approval requirement, and data sensitivity ceiling before registration.
 */
export class ToolRegistry {
  private readonly tools = new Map<string, ToolDefinition>();

  register<TInput, TOutput>(definition: ToolDefinition<TInput, TOutput>): void {
    if (definition.riskLevel === 'consequential' && !definition.requiresHumanApproval) {
      throw new Error(
        `Tool "${definition.name}" is marked consequential and must require human approval.`,
      );
    }
    if (this.tools.has(definition.name)) {
      throw new Error(`Tool "${definition.name}" is already registered.`);
    }
    this.tools.set(definition.name, definition as ToolDefinition);
  }

  get(name: string): ToolDefinition | undefined {
    return this.tools.get(name);
  }

  list(): readonly Omit<ToolDefinition, 'execute' | 'inputSchema'>[] {
    return Array.from(this.tools.values()).map(
      ({ execute: _execute, inputSchema: _schema, ...meta }) => meta,
    );
  }
}
