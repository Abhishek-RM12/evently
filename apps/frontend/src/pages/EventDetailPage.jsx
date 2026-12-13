import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Calendar, MapPin, Tag, Ticket } from 'lucide-react';
import { fetchEventByIdRequest } from '../lib/eventsApi';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { getButtonClasses } from '../components/ui/Button';
import { LoadingState } from '../components/common/LoadingState';
import { ErrorState } from '../components/common/ErrorState';
import { BookingPanel } from '../components/bookings/BookingPanel';
import { formatCurrency, formatEventDateTime } from '../utils/formatters';

export function EventDetailPage() {
  const { id } = useParams();

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['event-detail', id],
    queryFn: () => fetchEventByIdRequest(id),
    enabled: Boolean(id),
  });

  if (isLoading) {
    return <LoadingState label="Loading event details..." />;
  }

  if (isError) {
    return (
      <div className="space-y-4">
        <Link
          to="/events"
          className={getButtonClasses({ variant: 'ghost', size: 'sm' })}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to events
        </Link>
        <ErrorState
          title="Unable to load event"
          message={error?.message || 'This event could not be found.'}
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  const event = data?.data?.event;
  if (!event) return null;

  const isPast = new Date(event.eventDate).getTime() <= Date.now();
  const isSoldOut = event.availableSeats <= 0;
  const occupancyPct =
    event.totalSeats > 0
      ? Math.round(((event.totalSeats - event.availableSeats) / event.totalSeats) * 100)
      : 0;

  return (
    <div className="space-y-6">
      <Link
        to="/events"
        className={getButtonClasses({ variant: 'ghost', size: 'sm' })}
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to events
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7">
          <Card className="p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-wrap">
                <Badge tone="brand">{event.category}</Badge>
                <span className="text-xs font-semibold uppercase tracking-wider text-ink-subtle">
                  {event.eventCode}
                </span>
              </div>

              {isPast ? (
                <Badge tone="neutral">Event ended</Badge>
              ) : isSoldOut ? (
                <Badge tone="danger">Sold out</Badge>
              ) : (
                <Badge tone="success">{event.availableSeats} seats available</Badge>
              )}
            </div>

            <div className="space-y-3">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">
                {event.name}
              </h1>
              <p className="text-base text-ink-muted leading-relaxed">
                {event.description || 'No additional description provided for this event.'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-200">
              <div className="flex items-start gap-3">
                <Calendar className="h-5 w-5 text-brand-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-xs font-medium text-ink-subtle">Date &amp; time</p>
                  <p className="text-sm font-semibold text-ink">
                    {formatEventDateTime(event.eventDate)}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <MapPin className="h-5 w-5 text-brand-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-xs font-medium text-ink-subtle">Venue</p>
                  <p className="text-sm font-semibold text-ink">{event.venue}</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Tag className="h-5 w-5 text-brand-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-xs font-medium text-ink-subtle">Ticket price</p>
                  <p className="text-lg font-bold text-ink tabular-nums">
                    {formatCurrency(event.ticketPrice)}
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2">
              <div className="flex items-center justify-between text-sm tabular-nums">
                <span className="flex items-center gap-2 font-medium text-ink">
                  <Ticket className="h-4 w-4 text-brand-700" aria-hidden="true" />
                  Seat availability
                </span>
                <span className="font-semibold text-ink">
                  {event.availableSeats} of {event.totalSeats} seats remaining
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                <div
                  className="h-full bg-brand-700 transition-all"
                  style={{ width: `${100 - occupancyPct}%` }}
                />
              </div>
            </div>
          </Card>
        </div>

        <div className="lg:col-span-5">
          <BookingPanel event={event} onAvailabilityRefresh={() => refetch()} />
        </div>
      </div>
    </div>
  );
}
