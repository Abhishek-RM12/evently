import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Calendar, ShieldCheck, TicketCheck } from 'lucide-react';
import { apiClient } from '../lib/apiClient';
import { useAuth } from '../context/AuthContext';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { getButtonClasses } from '../components/ui/Button';
import { LoadingState } from '../components/common/LoadingState';
import { ErrorState } from '../components/common/ErrorState';

const foundationModules = [
  {
    icon: ShieldCheck,
    title: 'Authentication & Role Access',
    description:
      'JWT-secured registration and login with MEMBER and ADMIN role enforcement.',
  },
  {
    icon: Calendar,
    title: 'Event Discovery & Management',
    description:
      'Browse upcoming events, filter by venue, category, date, or price, and manage seat capacity.',
  },
  {
    icon: TicketCheck,
    title: 'Transactional Booking & Cancellation',
    description:
      'Concurrency-safe seat allocation, booking-time price snapshots, and atomic seat restoration.',
  },
];

export function HomePage() {
  const { isAuthenticated, isAdmin } = useAuth();
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['system-health'],
    queryFn: () => apiClient.get('/health'),
  });

  return (
    <div className="space-y-8">
      <section className="bg-surface border border-slate-200 rounded-2xl shadow-card p-6 sm:p-10">
        <div className="max-w-2xl space-y-4">
          <Badge tone="brand">Evently Platform</Badge>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">
            Event Ticket Booking Platform
          </h1>
          <p className="text-base text-ink-muted leading-relaxed">
            A clean, light-first booking experience backed by transactional
            MySQL seat inventory, strict schema validation, and test-driven
            domain services.
          </p>
          <div className="pt-2 flex flex-wrap items-center gap-3">
            <Link to="/events" className={getButtonClasses()}>
              Browse upcoming events
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            {isAuthenticated ? (
              <Link
                to={isAdmin ? '/admin' : '/dashboard'}
                className={getButtonClasses({ variant: 'secondary' })}
              >
                Go to {isAdmin ? 'Admin Console' : 'Dashboard'}
              </Link>
            ) : (
              <>
                <Link
                  to="/register"
                  className={getButtonClasses({ variant: 'secondary' })}
                >
                  Create account
                </Link>
                <Link
                  to="/login"
                  className={getButtonClasses({ variant: 'ghost' })}
                >
                  Sign in
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      <section aria-labelledby="modules-heading" className="space-y-4">
        <h2 id="modules-heading" className="text-lg font-semibold text-ink">
          Platform Capabilities
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {foundationModules.map(({ icon: Icon, title, description }) => (
            <Card key={title} className="p-6 flex flex-col gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-700 border border-brand-100">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="text-base font-semibold text-ink">{title}</h3>
              <p className="text-sm text-ink-muted leading-relaxed">
                {description}
              </p>
            </Card>
          ))}
        </div>
      </section>

      <section aria-labelledby="health-heading" className="space-y-4">
        <h2 id="health-heading" className="text-lg font-semibold text-ink">
          Backend Connectivity
        </h2>
        <Card className="p-6">
          {isLoading ? (
            <LoadingState label="Checking API health..." />
          ) : isError ? (
            <ErrorState
              title="Backend API not reachable"
              message={error?.message || 'Start the backend server to verify live connectivity.'}
              onRetry={() => refetch()}
            />
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-sm font-semibold text-ink">
                  API Service Status
                </p>
                <p className="text-xs text-ink-subtle">
                  Database: {data?.data?.database || 'unknown'}
                </p>
              </div>
              <Badge
                tone={data?.data?.status === 'ok' ? 'success' : 'warning'}
              >
                {data?.data?.status === 'ok' ? 'Connected' : 'Degraded'}
              </Badge>
            </div>
          )}
        </Card>
      </section>
    </div>
  );
}
