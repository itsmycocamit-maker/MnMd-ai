import { z } from 'zod';

/**
 * Data provenance guarantees we never mix simulated/demo numbers with
 * self-reported, verified, or live API metrics.
 */
export const DATA_PROVENANCE_LEVELS = ['demo', 'self_reported', 'verified', 'live'] as const;

export type DataProvenance = (typeof DATA_PROVENANCE_LEVELS)[number];

export const dataProvenanceSchema = z.enum(DATA_PROVENANCE_LEVELS);

export interface ProvenanceMeta {
  readonly label: string;
  readonly shortLabel: string;
  readonly description: string;
  readonly isAuthoritative: boolean;
}

export const PROVENANCE_METADATA: Readonly<Record<DataProvenance, ProvenanceMeta>> = {
  demo: {
    label: 'Demo / Simulated Data',
    shortLabel: 'Demo',
    description:
      'Synthetic placeholder information generated for interface previews and testing. Never use for real campaign decisions.',
    isAuthoritative: false,
  },
  self_reported: {
    label: 'Self-Reported',
    shortLabel: 'Self-reported',
    description: 'Entered directly by a brand or creator and not yet independently verified.',
    isAuthoritative: false,
  },
  verified: {
    label: 'Verified',
    shortLabel: 'Verified',
    description:
      'Checked through an authorised platform review or verified OAuth snapshot at the recorded timestamp.',
    isAuthoritative: true,
  },
  live: {
    label: 'Live API',
    shortLabel: 'Live',
    description: 'Fetched directly from an authorised external API integration.',
    isAuthoritative: true,
  },
};

export const provenancedValueSchema = <T extends z.ZodTypeAny>(valueSchema: T) =>
  z.object({
    value: valueSchema,
    provenance: dataProvenanceSchema,
    source: z.string().min(1).max(160),
    recordedAt: z.string().datetime(),
  });

export interface Provenanced<T> {
  readonly value: T;
  readonly provenance: DataProvenance;
  readonly source: string;
  readonly recordedAt: string;
}

export function createProvenancedValue<T>(
  value: T,
  provenance: DataProvenance,
  source: string,
  recordedAt: Date = new Date(),
): Provenanced<T> {
  return {
    value,
    provenance,
    source,
    recordedAt: recordedAt.toISOString(),
  };
}
