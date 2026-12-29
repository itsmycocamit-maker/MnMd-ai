import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { ApiClientError } from '../lib/api';

// eslint-disable-next-line react-refresh/only-export-components
export function errorMessageFromUnknown(err: unknown): string {
  if (err instanceof ApiClientError) {
    if (err.details.length > 0) {
      return `${err.message} (${err.details.map((d) => (d.field ? `${d.field}: ${d.message}` : d.message)).join('; ')})`;
    }
    return err.message;
  }
  return err instanceof Error ? err.message : 'Something went wrong. Please try again.';
}

export function FormAlert({
  kind,
  message,
}: {
  readonly kind: 'error' | 'success' | 'info';
  readonly message: string;
}) {
  const styles =
    kind === 'error'
      ? 'border-[#fca5a5] bg-[#fef2f2] text-[#991b1b]'
      : kind === 'success'
        ? 'border-[#99f6e4] bg-[#ecfdf8] text-[#115e59]'
        : 'border-[#fcd34d] bg-[#fffbeb] text-[#92400e]';
  const Icon = kind === 'success' ? CheckCircle2 : AlertCircle;

  return (
    <div
      role={kind === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-sm ${styles}`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="leading-snug">{message}</span>
    </div>
  );
}
