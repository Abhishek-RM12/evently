export function Card({ children, className = '' }) {
  return (
    <div
      className={`bg-surface border border-slate-200 rounded-xl shadow-card ${className}`}
    >
      {children}
    </div>
  );
}
