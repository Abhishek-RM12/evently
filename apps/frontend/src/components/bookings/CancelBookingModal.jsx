import { AlertCircle, AlertTriangle, Loader2 } from 'lucide-react';
import { Button } from '../ui/Button';
import { ModalDialog } from '../ui/ModalDialog';
import { formatCurrency, formatEventDateTime } from '../../utils/formatters';

export function CancelBookingModal({
  booking,
  isCancelling,
  errorMessage,
  onClose,
  onConfirm,
}) {
  return (
    <ModalDialog
      isOpen={Boolean(booking)}
      isBusy={isCancelling}
      labelledBy="cancel-booking-title"
      onClose={onClose}
    >
      {booking ? (
        <>
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-700 border border-amber-200">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h2 id="cancel-booking-title" className="text-lg font-bold text-ink">
                Cancel this booking?
              </h2>
              <p className="text-sm text-ink-muted">
                You are about to cancel <span className="font-semibold text-ink">{booking.quantity}</span>{' '}
                {booking.quantity === 1 ? 'ticket' : 'tickets'} for{' '}
                <span className="font-semibold text-ink">{booking.event?.name || 'this event'}</span>.
              </p>
              <p className="text-xs text-ink-subtle">
                Cancellation is permitted only before the event starts ({formatEventDateTime(booking.event?.eventDate)}).
                Released seats will be restored to the event, and this cancelled record will remain in your history.
              </p>
            </div>
          </div>

          <div className="mt-4 rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs text-ink-muted flex items-center justify-between tabular-nums">
            <span>Booking total</span>
            <span className="font-semibold text-ink">
              {formatCurrency(booking.totalAmount)}
            </span>
          </div>

          {errorMessage ? (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          ) : null}

          <div className="mt-6 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
            <Button
              variant="secondary"
              onClick={onClose}
              disabled={isCancelling}
              className="min-h-[44px]"
            >
              Keep booking
            </Button>
            <Button
              variant="danger"
              onClick={onConfirm}
              disabled={isCancelling}
              className="min-h-[44px]"
            >
              {isCancelling ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Cancelling...
                </>
              ) : (
                'Confirm cancellation'
              )}
            </Button>
          </div>
        </>
      ) : null}
    </ModalDialog>
  );
}
