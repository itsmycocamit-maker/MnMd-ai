import { AlertTriangle, CheckCircle2, Loader2, ServerOff, Wrench } from 'lucide-react';

export type HonestStatusKind =
  | 'checking'
  | 'ok'
  | 'up'
  | 'degraded'
  | 'not_configured'
  | 'mock'
  | 'down'
  | 'unhealthy'
  | 'offline';

interface StatusVisual {
  readonly label: string;
  readonly className: string;
}

const VISUAL_MAP: Readonly<Record<HonestStatusKind, StatusVisual>> = {
  checking: {
    label: 'Checking',
    className: 'bg-[#f1f5f9] text-[#475569] border-[#cbd5e1]',
  },
  ok: {
    label: 'Healthy',
    className: 'bg-[#ecfdf8] text-[#0f766e] border-[#99f6e4]',
  },
  up: {
    label: 'Connected',
    className: 'bg-[#ecfdf8] text-[#0f766e] border-[#99f6e4]',
  },
  degraded: {
    label: 'Degraded',
    className: 'bg-[#fffbeb] text-[#b45309] border-[#fcd34d]',
  },
  not_configured: {
    label: 'Not configured',
    className: 'bg-[#fffbeb] text-[#b45309] border-[#fcd34d]',
  },
  mock: {
    label: 'Mock adapter',
    className: 'bg-[#f1f5f9] text-[#334155] border-[#cbd5e1]',
  },
  down: {
    label: 'Down',
    className: 'bg-[#fef2f2] text-[#b91c1c] border-[#fca5a5]',
  },
  unhealthy: {
    label: 'Unhealthy',
    className: 'bg-[#fef2f2] text-[#b91c1c] border-[#fca5a5]',
  },
  offline: {
    label: 'API offline',
    className: 'bg-[#fef2f2] text-[#b91c1c] border-[#fca5a5]',
  },
};

export function StatusIndicator({
  status,
  labelOverride,
}: {
  readonly status: HonestStatusKind;
  readonly labelOverride?: string | undefined;
}) {
  const visual = VISUAL_MAP[status];
  const Icon =
    status === 'checking'
      ? Loader2
      : status === 'ok' || status === 'up'
        ? CheckCircle2
        : status === 'down' || status === 'unhealthy' || status === 'offline'
          ? ServerOff
          : status === 'mock'
            ? Wrench
            : AlertTriangle;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${visual.className}`}
    >
      <Icon
        className={`h-3.5 w-3.5 shrink-0 ${status === 'checking' ? 'animate-spin' : ''}`}
        aria-hidden="true"
      />
      {labelOverride ?? visual.label}
    </span>
  );
}
