import { forwardRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

export const FormField = forwardRef(function FormField(
  { id, label, error, hint, type = 'text', className = '', ...props },
  ref
) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-ink">
        {label}
      </label>
      <input
        id={id}
        ref={ref}
        type={type}
        aria-invalid={error ? 'true' : 'false'}
        className={`w-full rounded-lg border bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-subtle shadow-sm transition-colors ${
          error
            ? 'border-rose-400 focus-visible:ring-rose-500'
            : 'border-slate-300 hover:border-slate-400'
        } ${className}`}
        {...props}
      />
      {hint && !error ? <p className="text-xs text-ink-subtle">{hint}</p> : null}
      {error ? (
        <p role="alert" className="text-xs font-medium text-rose-600">
          {error}
        </p>
      ) : null}
    </div>
  );
});

export const PasswordInput = forwardRef(function PasswordInput(
  { id, label, error, hint, className = '', ...props },
  ref
) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-ink">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          ref={ref}
          type={visible ? 'text' : 'password'}
          aria-invalid={error ? 'true' : 'false'}
          className={`w-full rounded-lg border bg-surface pl-3.5 pr-11 py-2.5 text-sm text-ink placeholder:text-ink-subtle shadow-sm transition-colors ${
            error
              ? 'border-rose-400 focus-visible:ring-rose-500'
              : 'border-slate-300 hover:border-slate-400'
          } ${className}`}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          className="absolute inset-y-0 right-0 flex items-center px-3 text-ink-subtle hover:text-ink rounded-r-lg"
        >
          {visible ? (
            <EyeOff className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Eye className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>
      {hint && !error ? <p className="text-xs text-ink-subtle">{hint}</p> : null}
      {error ? (
        <p role="alert" className="text-xs font-medium text-rose-600">
          {error}
        </p>
      ) : null}
    </div>
  );
});
