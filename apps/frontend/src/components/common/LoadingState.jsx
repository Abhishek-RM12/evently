import { Loader2 } from 'lucide-react';

export function LoadingState({ label = 'Loading content...' }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center py-12 px-4 text-center"
    >
      <Loader2
        className="h-7 w-7 animate-spin text-brand-700"
        aria-hidden="true"
      />
      <p className="mt-3 text-sm font-medium text-ink-muted">{label}</p>
    </div>
  );
}
