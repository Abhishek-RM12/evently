import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  MapPin,
  Ticket,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { cancelBookingRequest, fetchMyBookingsRequest } from '../lib/bookingsApi';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button, getButtonClasses } from '../components/ui/Button';
import { LoadingState } from '../components/common/LoadingState';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorState } from '../components/common/ErrorState';
import { Pagination } from '../components/common/Pagination';
import { CancelBookingModal } from '../components/bookings/CancelBookingModal';
import { formatCurrency, formatEventDateTime } from '../utils/formatters';

export function MyBookingsPage() {
  const { user, executeSessionQuery } = useAuth();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [cancellingBooking, setCancellingBooking] = useState(null);
  const [cancelError, setCancelError] = useState(null);
  const [cancelSuccess, setCancelSuccess] = useState(null);

  const activeUserId = user?.id ?? null;

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['my-bookings', activeUserId, { page, statusFilter }],
    enabled: Boolean(activeUserId),
    queryFn: () =>
      executeSessionQuery(() =>
        fetchMyBookingsRequest({
          page,
          limit: 10,
          status: statusFilter || undefined,
        })
      ),
  });

  const cancelMutation = useMutation({
    mutationFn: (bookingId) => cancelBookingRequest(bookingId),
    onSuccess: (response) => {
      const updated = response?.data?.booking;
      setCancellingBooking(null);
      setCancelError(null);
      setCancelSuccess(
        `Booking for "${updated?.event?.name || 'event'}" has been cancelled and its seats have been restored.`
      );
      queryClient.invalidateQueries({ queryKey: ['my-bookings', activeUserId] });
      queryClient.invalidateQueries({ queryKey: ['events'] });
      queryClient.invalidateQueries({ queryKey: ['event-detail'] });
      queryClient.invalidateQueries({ queryKey: ['admin-events'] });
    },
    onError: (err) => {
      setCancelError(err?.message || 'Unable to cancel booking.');
      if (err?.code === 'BOOKING_ALREADY_CANCELLED' || err?.code === 'EVENT_ALREADY_STARTED') {
        queryClient.invalidateQueries({ queryKey: ['my-bookings', activeUserId] });
      }
    },
  });

  const bookings = data?.data?.bookings || [];
  const meta = data?.meta || { page: 1, totalPages: 1, total: 0 };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">
            My Bookings
          </h1>
          <p className="text-sm sm:text-base text-ink-muted">
            Review confirmed tickets, historical bookings, and manage cancellations before event start.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="bookings-status-filter" className="text-xs font-medium text-ink-muted">
            Status:
          </label>
          <select
            id="bookings-status-filter"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-surface px-3 py-2 text-sm text-ink whitespace-nowrap min-w-[148px]"
          >
            <option value="">All bookings</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>
      </div>

      {cancelSuccess ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{cancelSuccess}</span>
        </div>
      ) : null}

      {isLoading ? (
        <LoadingState label="Loading your bookings..." />
      ) : isError ? (
        <ErrorState
          title="Unable to load bookings"
          message={error?.message || 'Could not retrieve your booking history.'}
          onRetry={() => refetch()}
        />
      ) : bookings.length === 0 ? (
        <EmptyState
          icon={Ticket}
          title={statusFilter ? `No ${statusFilter.toLowerCase()} bookings` : 'No bookings yet'}
          description={
            statusFilter
              ? 'Try clearing the status filter to view your full booking history.'
              : 'Browse upcoming events and reserve tickets to see your bookings here.'
          }
          action={
            statusFilter ? (
              <Button variant="secondary" size="sm" onClick={() => setStatusFilter('')}>
                Show all bookings
              </Button>
            ) : (
              <Link to="/events" className={getButtonClasses({ size: 'sm' })}>
                Browse events
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            )
          }
        />
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const eventDateMs = booking.event?.eventDate
              ? new Date(booking.event.eventDate).getTime()
              : 0;
            const hasEventStarted = eventDateMs > 0 && eventDateMs <= Date.now();
            const isConfirmed = booking.status === 'CONFIRMED';
            const canCancel = isConfirmed && !hasEventStarted;

            return (
              <Card key={booking.id} className="p-5 sm:p-6">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                  <div className="space-y-3 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={isConfirmed ? 'success' : 'danger'}>
                        {booking.status}
                      </Badge>
                      {booking.event?.category ? (
                        <Badge tone="brand">{booking.event.category}</Badge>
                      ) : null}
                      <span className="text-xs font-mono text-ink-subtle break-all">
                        Ref: {booking.id}
                      </span>
                    </div>

                    <div>
                      {booking.event ? (
                        <Link
                          to={`/events/${booking.event.id}`}
                          className="text-lg font-semibold text-ink hover:text-brand-700 transition-colors"
                        >
                          {booking.event.name}
                        </Link>
                      ) : (
                        <h2 className="text-lg font-semibold text-ink">Event booking</h2>
                      )}
                      {booking.event?.eventCode ? (
                        <p className="text-xs text-ink-subtle uppercase tracking-wide mt-0.5">
                          {booking.event.eventCode}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-ink-muted">
                      {booking.event?.eventDate ? (
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="h-4 w-4 text-ink-subtle" aria-hidden="true" />
                          {formatEventDateTime(booking.event.eventDate)}
                        </span>
                      ) : null}
                      {booking.event?.venue ? (
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="h-4 w-4 text-ink-subtle" aria-hidden="true" />
                          {booking.event.venue}
                        </span>
                      ) : null}
                    </div>

                    <p className="text-xs text-ink-subtle">
                      Booked on {formatEventDateTime(booking.bookedAt)}
                      {booking.cancelledAt
                        ? ` · Cancelled on ${formatEventDateTime(booking.cancelledAt)}`
                        : ''}
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end justify-between gap-4 pt-4 lg:pt-0 border-t lg:border-t-0 border-slate-100 shrink-0">
                    <div className="text-left sm:text-left lg:text-right tabular-nums space-y-0.5">
                      <p className="text-xs text-ink-muted">
                        {booking.quantity} {booking.quantity === 1 ? 'ticket' : 'tickets'} ×{' '}
                        {formatCurrency(booking.unitPriceSnapshot)}
                      </p>
                      <p className="text-xl font-bold text-ink">
                        {formatCurrency(booking.totalAmount)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {booking.event ? (
                        <Link
                          to={`/events/${booking.event.id}`}
                          className={getButtonClasses({
                            variant: 'secondary',
                            size: 'sm',
                            className: 'min-h-[40px]',
                          })}
                        >
                          View event
                        </Link>
                      ) : null}

                      {canCancel ? (
                        <Button
                          variant="danger"
                          size="sm"
                          className="min-h-[40px]"
                          onClick={() => {
                            setCancelError(null);
                            setCancelSuccess(null);
                            setCancellingBooking(booking);
                          }}
                        >
                          <XCircle className="h-4 w-4" aria-hidden="true" />
                          Cancel booking
                        </Button>
                      ) : isConfirmed && hasEventStarted ? (
                        <span className="text-xs font-medium text-ink-subtle px-2.5 py-1.5 rounded-lg bg-slate-100 border border-slate-200">
                          Event started
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}

          <Pagination
            page={meta.page}
            totalPages={meta.totalPages}
            total={meta.total}
            onPageChange={setPage}
            itemLabel="booking"
          />
        </div>
      )}

      <CancelBookingModal
        booking={cancellingBooking}
        isCancelling={cancelMutation.isPending}
        errorMessage={cancelError}
        onClose={() => {
          setCancellingBooking(null);
          setCancelError(null);
        }}
        onConfirm={() => cancelMutation.mutate(cancellingBooking.id)}
      />
    </div>
  );
}
