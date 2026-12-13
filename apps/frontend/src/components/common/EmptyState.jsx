import { CalendarX2 } from 'lucide-react';

export function EmptyState({
  icon: Icon = CalendarX2,
  title = 'Nothing to show yet',
  description = 'Items will appear here once available.',
  action = null,
}) {
  return (
    <div className="bg-surface border border-slate-200 rounded-xl p-10 text-center">
      <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-ink-muted">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <h2 className="text-base font-semibold text-ink">{title}</h2>
      <p className="mt-1.5 text-sm text-ink-muted max-w-md mx-auto">
        {description}
      </p>
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </div>
  );
}
