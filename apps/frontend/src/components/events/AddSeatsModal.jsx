import { useEffect, useState } from 'react';
import { AlertCircle, Loader2, PlusCircle, X } from 'lucide-react';
import { Button } from '../ui/Button';
import { FormField } from '../ui/FormField';
import { ModalDialog } from '../ui/ModalDialog';

export function AddSeatsModal({
  event,
  isSubmitting,
  errorMessage,
  onClose,
  onConfirm,
}) {
  const [seatsInput, setSeatsInput] = useState('25');
  const [validationError, setValidationError] = useState(null);

  useEffect(() => {
    setSeatsInput('25');
    setValidationError(null);
  }, [event]);

  const parsedSeats = Number(seatsInput);
  const isValid =
    seatsInput !== '' && Number.isInteger(parsedSeats) && parsedSeats >= 1 && parsedSeats <= 1000000;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!isValid) {
      setValidationError('Enter a whole number of at least 1 seat.');
      return;
    }
    setValidationError(null);
    onConfirm(parsedSeats);
  };

  return (
    <ModalDialog
      isOpen={Boolean(event)}
      isBusy={isSubmitting}
      labelledBy="add-seats-modal-title"
      onClose={onClose}
    >
      {event ? (
        <>
          <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-200">
            <div className="flex items-center gap-2.5">
              <PlusCircle className="h-5 w-5 text-brand-700" aria-hidden="true" />
              <h2 id="add-seats-modal-title" className="text-lg font-bold text-ink">
                Add Seats
              </h2>
            </div>
            <button
              type="button"
              aria-label="Close modal"
              onClick={onClose}
              disabled={isSubmitting}
              className="min-h-[44px] min-w-[44px] lg:min-h-0 lg:min-w-0 inline-flex items-center justify-center p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-slate-100"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-sm space-y-1">
            <p className="font-semibold text-ink">{event.name}</p>
            <p className="text-xs text-ink-muted tabular-nums">
              Current capacity: {event.availableSeats} available / {event.totalSeats} total seats
            </p>
          </div>

          {errorMessage ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          ) : null}

          <FormField
            id="add-seats-count"
            label="Additional seats to add"
            type="number"
            min={1}
            step={1}
            value={seatsInput}
            onChange={(e) => {
              setSeatsInput(e.target.value);
              const val = Number(e.target.value);
              if (e.target.value === '' || !Number.isInteger(val) || val < 1) {
                setValidationError('Enter a whole number of at least 1 seat.');
              } else {
                setValidationError(null);
              }
            }}
            error={validationError}
            hint={
              isValid
                ? `Will add ${parsedSeats} seats (projected: ${event.availableSeats + parsedSeats} available / ${event.totalSeats + parsedSeats} total).`
                : 'Must be a positive whole number.'
            }
          />

          <div className="pt-2 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
            <Button
              variant="secondary"
              onClick={onClose}
              disabled={isSubmitting}
              className="min-h-[44px]"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || !isValid}
              className="min-h-[44px]"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Adding seats...
                </>
              ) : (
                `Add ${isValid ? parsedSeats : ''} seats`.trim()
              )}
            </Button>
          </div>
        </form>
        </>
      ) : null}
    </ModalDialog>
  );
}
