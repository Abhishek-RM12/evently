import { AlertCircle, Loader2, Trash2 } from 'lucide-react';
import { Button } from '../ui/Button';
import { ModalDialog } from '../ui/ModalDialog';

export function DeleteEventModal({
  event,
  isDeleting,
  errorMessage,
  onCancel,
  onConfirm,
}) {
  return (
    <ModalDialog
      isOpen={Boolean(event)}
      isBusy={isDeleting}
      labelledBy="delete-modal-title"
      onClose={onCancel}
    >
      {event ? (
        <>
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-600">
              <Trash2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h2 id="delete-modal-title" className="text-lg font-bold text-ink">
                Delete event?
              </h2>
              <p className="text-sm text-ink-muted">
                Are you sure you want to permanently delete{' '}
                <span className="font-semibold text-ink">{event.name}</span> (
                {event.eventCode})? Events with existing bookings cannot be deleted.
              </p>
            </div>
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

          <div className="mt-6 flex items-center justify-end gap-3">
            <Button variant="secondary" onClick={onCancel} disabled={isDeleting}>
              Cancel
            </Button>
            <Button variant="danger" onClick={onConfirm} disabled={isDeleting}>
              {isDeleting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Deleting...
                </>
              ) : (
                'Confirm delete'
              )}
            </Button>
          </div>
        </>
      ) : null}
    </ModalDialog>
  );
}
