import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { getButtonClasses } from '../components/ui/Button';

export function NotFoundPage() {
  return (
    <Card className="max-w-lg mx-auto p-8 text-center">
      <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">
        404
      </p>
      <h1 className="mt-2 text-xl font-bold text-ink">Page not found</h1>
      <p className="mt-2 text-sm text-ink-muted">
        The page you requested does not exist or has not been implemented yet.
      </p>
      <div className="mt-6 flex justify-center">
        <Link
          to="/"
          className={getButtonClasses({ variant: 'secondary', size: 'sm' })}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Return to overview
        </Link>
      </div>
    </Card>
  );
}
