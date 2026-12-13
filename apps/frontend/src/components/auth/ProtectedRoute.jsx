import { Link, Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { LoadingState } from '../common/LoadingState';
import { Card } from '../ui/Card';
import { getButtonClasses } from '../ui/Button';

export function ProtectedRoute({ children, allowedRoles = [] }) {
  const { user, isAuthenticated, isInitializing } = useAuth();
  const location = useLocation();

  if (isInitializing) {
    return <LoadingState label="Verifying your session..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(user?.role)) {
    return (
      <Card className="max-w-lg mx-auto p-8 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="text-xl font-bold text-ink">Access denied</h1>
        <p className="mt-2 text-sm text-ink-muted">
          Your account role ({user?.role || 'UNKNOWN'}) does not have permission to view this page.
        </p>
        <div className="mt-6 flex justify-center">
          <Link
            to="/"
            className={getButtonClasses({ variant: 'secondary', size: 'sm' })}
          >
            Return to overview
          </Link>
        </div>
      </Card>
    );
  }

  return children;
}
