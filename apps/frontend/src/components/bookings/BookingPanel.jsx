import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Loader2,
  Lock,
  MapPin,
  Minus,
  Plus,
  ShieldAlert,
  Ticket,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { bookEventRequest } from '../../lib/bookingsApi';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Button, getButtonClasses } from '../ui/Button';
import { formatCurrency, formatEventDateTime } from '../../utils/formatters';

export function BookingPanel({ event, onAvailabilityRefresh }) {
  const { user, isAuthenticated, isAdmin } = useAuth();
  const location = useLocation();
  const queryClient = useQueryClient();

  const [ticketsInput, setTicketsInput] = useState('1');
  const [confirming, setConfirming] = useState(false);
  const [validationError, setValidationError] = useState(null);
  const [serverError, setServerError] = useState(null);
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  const isPast = new Date(event.eventDate).getTime() <= Date.now();
  const isSoldOut = event.availableSeats <= 0;
  const maxSeats = Math.max(0, Number(event.availableSeats || 0));

  useEffect(() => {
    setValidationError(null);
    if (maxSeats > 0 && Number(ticketsInput) > maxSeats) {
      setTicketsInput(String(maxSeats));
    }
  }, [maxSeats]); // eslint-disable-line react-hooks/exhaustive-deps

  const bookMutation = useMutation({
    mutationFn: (tickets) => bookEventRequest(event.id, tickets),
    onSuccess: (response) => {
      setConfirmedBooking(response?.data?.booking || null);
      setConfirming(false);
      setServerError(null);
      queryClient.invalidateQueries({ queryKey: ['event-detail', event.id] });
      queryClient.invalidateQueries({ queryKey: ['events'] });
      queryClient.invalidateQueries({ queryKey: ['admin-events'] });
      queryClient.invalidateQueries({ queryKey: ['my-bookings'] });
    },
    onError: (error) => {
      setConfirming(false);
      setServerError(error?.message || 'Unable to complete your booking.');
      if (error?.code === 'INSUFFICIENT_SEATS') {
        queryClient.invalidateQueries({ queryKey: ['events'] });
        if (onAvailabilityRefresh) {
          onAvailabilityRefresh();
        } else {
          queryClient.invalidateQueries({ queryKey: ['event-detail', event.id] });
        }
      }
    },
  });

  const parsedTickets = Number(ticketsInput);
  const isQuantityValid =
    Number.isInteger(parsedTickets) &&
    parsedTickets >= 1 &&
    (maxSeats === 0 || parsedTickets <= maxSeats);

  const estimatedTotal = isQuantityValid
    ? (Math.round(Number(event.ticketPrice) * 100) * parsedTickets) / 100
    : 0;

  const validateQuantity = (rawValue) => {
    const num = Number(rawValue);
    if (rawValue === '' || Number.isNaN(num) || !Number.isInteger(num)) {
      setValidationError('Ticket quantity must be a whole number.');
      return false;
    }
    if (num < 1) {
      setValidationError('Select at least 1 ticket.');
      return false;
    }
    if (num > maxSeats) {
      setValidationError(
        `Only ${maxSeats} ${maxSeats === 1 ? 'seat is' : 'seats are'} currently available.`
      );
      return false;
    }
    setValidationError(null);
    return true;
  };

  const handleQuantityChange = (nextValue) => {
    setTicketsInput(nextValue);
    setConfirming(false);
    setServerError(null);
    validateQuantity(nextValue);
  };

  const handleStep = (delta) => {
    const base = Number.isInteger(parsedTickets) ? parsedTickets : 1;
    const next = Math.min(Math.max(1, base + delta), Math.max(1, maxSeats));
    handleQuantityChange(String(next));
  };

  const handleRequestConfirmation = (e) => {
    e.preventDefault();
    setServerError(null);
    if (!validateQuantity(ticketsInput)) {
      return;
    }
    setConfirming(true);
  };

  const handleConfirmBooking = () => {
    if (bookMutation.isPending) return;
    if (!validateQuantity(ticketsInput)) {
      setConfirming(false);
      return;
    }
    bookMutation.mutate(parsedTickets);
  };

  if (confirmedBooking) {
    const bookedEvent = confirmedBooking.event || event;
    return (
      <Card className="p-6 space-y-5 border-emerald-200">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <Badge tone="success">Booking confirmed</Badge>
            <h2 className="mt-2 text-lg font-bold text-ink">
              Your tickets are reserved
            </h2>
            <p className="text-xs text-ink-subtle mt-0.5 break-all">
              Reference ID: <span className="font-mono text-ink">{confirmedBooking.id}</span>
            </p>
          </div>
        </div>

        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2.5 text-sm">
          <p className="font-semibold text-ink">{bookedEvent.name}</p>
          <div className="flex items-center gap-2 text-ink-muted">
            <Calendar className="h-4 w-4 text-ink-subtle shrink-0" aria-hidden="true" />
            <span>{formatEventDateTime(bookedEvent.eventDate)}</span>
          </div>
          <div className="flex items-center gap-2 text-ink-muted">
            <MapPin className="h-4 w-4 text-ink-subtle shrink-0" aria-hidden="true" />
            <span>{bookedEvent.venue}</span>
          </div>
          <div className="pt-2.5 border-t border-slate-200 space-y-1.5 tabular-nums">
            <div className="flex items-center justify-between text-ink-muted">
              <span>Tickets</span>
              <span className="font-semibold text-ink">{confirmedBooking.quantity}</span>
            </div>
            <div className="flex items-center justify-between text-ink-muted">
              <span>Unit price</span>
              <span className="font-semibold text-ink">
                {formatCurrency(confirmedBooking.unitPriceSnapshot)}
              </span>
            </div>
            <div className="flex items-center justify-between text-base font-bold text-ink pt-1 border-t border-slate-200">
              <span>Total paid</span>
              <span>{formatCurrency(confirmedBooking.totalAmount)}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <Link
            to="/bookings"
            className={getButtonClasses({ className: 'flex-1 min-h-[44px]' })}
          >
            View My Bookings
          </Link>
          <Button
            variant="secondary"
            className="min-h-[44px]"
            onClick={() => {
              setConfirmedBooking(null);
              setTicketsInput('1');
            }}
          >
            Book more
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <Card className="p-6 space-y-5 lg:sticky lg:top-24">
      <div className="flex items-baseline justify-between gap-2 pb-4 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-ink-subtle uppercase tracking-wider">
            Ticket price
          </p>
          <p className="text-2xl font-bold text-ink tabular-nums">
            {formatCurrency(event.ticketPrice)}
          </p>
        </div>
        <Badge tone={isPast ? 'neutral' : isSoldOut ? 'danger' : 'success'}>
          {isPast
            ? 'Event ended'
            : isSoldOut
              ? 'Sold out'
              : `${event.availableSeats} available`}
        </Badge>
      </div>

      {isPast ? (
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2">
          <p className="text-sm font-semibold text-ink">Booking closed</p>
          <p className="text-sm text-ink-muted">
            This event has already started or ended. Ticket reservations are disabled.
          </p>
          <Button disabled className="w-full min-h-[44px] mt-1">
            Event already started
          </Button>
        </div>
      ) : isSoldOut ? (
        <div className="rounded-xl bg-rose-50/70 border border-rose-200 p-4 space-y-2">
          <p className="text-sm font-semibold text-rose-800">Sold out</p>
          <p className="text-sm text-rose-700">
            All seats for this event are currently reserved.
          </p>
          <Button disabled className="w-full min-h-[44px] mt-1">
            Sold out
          </Button>
        </div>
      ) : !isAuthenticated ? (
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
          <div className="flex items-start gap-2.5">
            <Lock className="h-4 w-4 text-brand-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-ink">Sign in to book tickets</p>
              <p className="text-xs text-ink-muted">
                Member sign-in is required to reserve seats and manage bookings.
              </p>
            </div>
          </div>
          <Link
            to="/login"
            state={{ from: location.pathname }}
            className={getButtonClasses({ className: 'w-full min-h-[44px]' })}
          >
            Sign in to book
          </Link>
        </div>
      ) : isAdmin || user?.role !== 'MEMBER' ? (
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 flex items-start gap-2.5">
          <ShieldAlert className="h-4 w-4 text-ink-muted shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-ink">Member-only booking</p>
            <p className="text-xs text-ink-muted">
              Administrator accounts manage event capacity and cannot place member ticket bookings.
            </p>
          </div>
        </div>
      ) : (
        <form onSubmit={handleRequestConfirmation} noValidate className="space-y-4">
          {serverError ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-700"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{serverError}</span>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <label htmlFor="booking-ticket-quantity" className="block text-sm font-medium text-ink">
              Number of tickets
            </label>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                aria-label="Decrease ticket quantity"
                disabled={bookMutation.isPending || parsedTickets <= 1}
                onClick={() => handleStep(-1)}
                className="min-h-[44px] min-w-[44px] px-0"
              >
                <Minus className="h-4 w-4" aria-hidden="true" />
              </Button>
              <input
                id="booking-ticket-quantity"
                type="number"
                min={1}
                max={maxSeats}
                step={1}
                disabled={bookMutation.isPending}
                value={ticketsInput}
                onChange={(e) => handleQuantityChange(e.target.value)}
                aria-invalid={validationError ? 'true' : 'false'}
                className={`w-full min-h-[44px] text-center rounded-lg border bg-surface px-3 py-2 text-base font-semibold text-ink tabular-nums ${
                  validationError
                    ? 'border-rose-400 focus-visible:ring-rose-500'
                    : 'border-slate-300'
                }`}
              />
              <Button
                variant="secondary"
                size="sm"
                aria-label="Increase ticket quantity"
                disabled={bookMutation.isPending || parsedTickets >= maxSeats}
                onClick={() => handleStep(1)}
                className="min-h-[44px] min-w-[44px] px-0"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
            {validationError ? (
              <p role="alert" className="text-xs font-medium text-rose-600">
                {validationError}
              </p>
            ) : (
              <p className="text-xs text-ink-subtle">
                Select between 1 and {maxSeats} {maxSeats === 1 ? 'ticket' : 'tickets'}.
              </p>
            )}
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-sm tabular-nums">
            <div className="flex items-center justify-between text-ink-muted">
              <span>
                {formatCurrency(event.ticketPrice)} × {isQuantityValid ? parsedTickets : 0}
              </span>
              <span className="font-medium text-ink">
                {formatCurrency(estimatedTotal)}
              </span>
            </div>
            <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-base font-bold text-ink">
              <span>Estimated total</span>
              <span>{formatCurrency(estimatedTotal)}</span>
            </div>
            <p className="text-xs text-ink-subtle">
              Final total and unit price are confirmed by the server at booking time.
            </p>
          </div>

          {confirming ? (
            <div className="rounded-xl border border-brand-100 bg-brand-50/70 p-4 space-y-3">
              <p className="text-sm font-semibold text-ink">
                Confirm booking for {parsedTickets}{' '}
                {parsedTickets === 1 ? 'ticket' : 'tickets'}?
              </p>
              <p className="text-xs text-ink-muted">
                Estimated total: <span className="font-semibold text-ink">{formatCurrency(estimatedTotal)}</span>
              </p>
              <div className="flex flex-col sm:flex-row gap-2">
                <Button
                  type="button"
                  disabled={bookMutation.isPending}
                  onClick={handleConfirmBooking}
                  className="flex-1 min-h-[44px]"
                >
                  {bookMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Confirming...
                    </>
                  ) : (
                    'Confirm booking'
                  )}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={bookMutation.isPending}
                  onClick={() => setConfirming(false)}
                  className="min-h-[44px]"
                >
                  Edit
                </Button>
              </div>
            </div>
          ) : (
            <Button
              type="submit"
              disabled={!isQuantityValid || bookMutation.isPending}
              className="w-full min-h-[44px]"
            >
              <Ticket className="h-4 w-4" aria-hidden="true" />
              Book tickets
            </Button>
          )}
        </form>
      )}
    </Card>
  );
}
