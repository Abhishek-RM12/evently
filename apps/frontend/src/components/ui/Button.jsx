const baseStyles =
  'inline-flex items-center justify-center gap-2 font-medium rounded-lg whitespace-nowrap transition-colors focus-visible:outline-none disabled:opacity-50 disabled:cursor-not-allowed';

const variantStyles = {
  primary: 'bg-brand-700 text-white hover:bg-brand-800 shadow-sm',
  secondary:
    'bg-surface text-ink border border-slate-300 hover:bg-slate-50 shadow-sm',
  ghost: 'bg-transparent text-ink-muted hover:text-ink hover:bg-slate-100',
  danger: 'bg-rose-600 text-white hover:bg-rose-700 shadow-sm',
};

const sizeStyles = {
  sm: 'min-h-[44px] lg:min-h-0 px-3 py-1.5 text-sm',
  md: 'min-h-[44px] lg:min-h-0 px-4 py-2 text-sm',
  lg: 'min-h-[44px] px-5 py-2.5 text-base',
};

export function getButtonClasses({ variant = 'primary', size = 'md', className = '' } = {}) {
  return `${baseStyles} ${variantStyles[variant] || variantStyles.primary} ${sizeStyles[size] || sizeStyles.md} ${className}`;
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  className = '',
  disabled = false,
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={getButtonClasses({ variant, size, className })}
      {...props}
    >
      {children}
    </button>
  );
}
