import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, ShieldCheck, Ticket } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { getButtonClasses } from '../components/ui/Button';

export function MemberDashboardPage() {
  const { user, isAdmin } = useAuth();

  return (
    <div className="space-y-6">
      <Card className="p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <Badge tone="brand">Authenticated Session</Badge>
            <h1 className="text-2xl font-bold text-ink">
              Welcome, {user?.name}
            </h1>
            <p className="text-sm text-ink-muted">
              Signed in as {user?.email}
            </p>
          </div>
          <Badge tone={isAdmin ? 'success' : 'neutral'}>
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Role: {user?.role}
          </Badge>
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Card className="p-6 flex flex-col justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700 border border-brand-100">
              <Calendar className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-ink">Upcoming Events</h2>
              <p className="text-sm text-ink-muted">
                Browse upcoming schedules, check real-time seat availability, and reserve tickets.
              </p>
            </div>
          </div>
          <div>
            <Link to="/events" className={getButtonClasses({ size: 'sm' })}>
              Browse events
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </Card>

        <Card className="p-6 flex flex-col justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-ink-muted">
              <Ticket className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-ink">
                {isAdmin ? 'Admin Event Console' : 'My Bookings'}
              </h2>
              <p className="text-sm text-ink-muted">
                {isAdmin
                  ? 'Create events, adjust capacity, and add seats across upcoming schedules.'
                  : 'View confirmed tickets, historical pricing snapshots, and cancel before event start.'}
              </p>
            </div>
          </div>
          <div>
            <Link
              to={isAdmin ? '/admin' : '/bookings'}
              className={getButtonClasses({ variant: 'secondary', size: 'sm' })}
            >
              {isAdmin ? 'Open Admin Console' : 'View My Bookings'}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
