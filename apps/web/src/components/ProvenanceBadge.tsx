import { PROVENANCE_METADATA, type DataProvenance } from '@influence-ai/shared';

const TONE_MAP: Readonly<Record<DataProvenance, string>> = {
  demo: 'bg-[#f1f5f9] text-[#334155] border-[#cbd5e1]',
  self_reported: 'bg-[#fffbeb] text-[#92400e] border-[#fcd34d]',
  verified: 'bg-[#ecfdf8] text-[#115e59] border-[#5eead4]',
  live: 'bg-[#fff2ea] text-[#9a3412] border-[#fdba74]',
};

export function ProvenanceBadge({ level }: { readonly level: DataProvenance }) {
  const meta = PROVENANCE_METADATA[level];
  return (
    <span
      title={meta.description}
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium tracking-wide ${TONE_MAP[level]}`}
    >
      {meta.shortLabel}
    </span>
  );
}
