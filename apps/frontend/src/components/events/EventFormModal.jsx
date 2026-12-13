import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertCircle, Loader2, X } from 'lucide-react';
import { Button } from '../ui/Button';
import { FormField } from '../ui/FormField';
import { ModalDialog } from '../ui/ModalDialog';
import { toDateTimeLocalInputValue } from '../../utils/formatters';

function buildEventFormSchema(isEdit) {
  return z.object({
    eventCode: z
      .string()
      .trim()
      .min(2, 'Event code must be at least 2 characters.')
      .max(64, 'Event code must not exceed 64 characters.')
      .transform((val) => val.toUpperCase()),
    name: z
      .string()
      .trim()
      .min(2, 'Event name must be at least 2 characters.')
      .max(200, 'Event name must not exceed 200 characters.'),
    venue: z
      .string()
      .trim()
      .min(2, 'Venue must be at least 2 characters.')
      .max(200, 'Venue must not exceed 200 characters.'),
    category: z
      .string()
      .trim()
      .min(2, 'Category must be at least 2 characters.')
      .max(100, 'Category must not exceed 100 characters.'),
    eventDate: z
      .string()
      .min(1, 'Event date and time is required.')
      .refine((value) => !Number.isNaN(new Date(value).getTime()), {
        message: 'Please provide a valid date and time.',
      })
      .refine(
        (value) => isEdit || new Date(value).getTime() > Date.now(),
        {
          message: 'New events must be scheduled in the future.',
        }
      ),
    ticketPrice: z.coerce
      .number({ invalid_type_error: 'Ticket price must be a number.' })
      .min(0, 'Ticket price cannot be negative.'),
    totalSeats: z.coerce
      .number({ invalid_type_error: 'Total seats must be a number.' })
      .int('Total seats must be a whole number.')
      .min(1, 'Total seats must be at least 1.'),
    description: z.string().trim().max(5000).optional(),
  });
}

export function EventFormModal({
  isOpen,
  event = null,
  onClose,
  onSubmitEvent,
}) {
  const isEdit = Boolean(event);
  const [serverError, setServerError] = useState(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(buildEventFormSchema(isEdit)),
    defaultValues: {
      eventCode: '',
      name: '',
      venue: '',
      category: '',
      eventDate: '',
      ticketPrice: 0,
      totalSeats: 50,
      description: '',
    },
  });

  useEffect(() => {
    setServerError(null);
    if (event) {
      reset({
        eventCode: event.eventCode || '',
        name: event.name || '',
        venue: event.venue || '',
        category: event.category || '',
        eventDate: toDateTimeLocalInputValue(event.eventDate),
        ticketPrice: event.ticketPrice ?? 0,
        totalSeats: event.totalSeats ?? 50,
        description: event.description || '',
      });
    } else {
      reset({
        eventCode: '',
        name: '',
        venue: '',
        category: '',
        eventDate: '',
        ticketPrice: 0,
        totalSeats: 50,
        description: '',
      });
    }
  }, [event, isOpen, reset]);

  const handleFormSubmit = async (values) => {
    setServerError(null);
    try {
      await onSubmitEvent({
        eventCode: values.eventCode,
        name: values.name,
        venue: values.venue,
        category: values.category,
        eventDate: new Date(values.eventDate).toISOString(),
        ticketPrice: Number(values.ticketPrice),
        totalSeats: Number(values.totalSeats),
        description: values.description || null,
      });
      onClose();
    } catch (error) {
      setServerError(error?.message || 'Failed to save event.');
    }
  };

  return (
    <ModalDialog
      isOpen={isOpen}
      isBusy={isSubmitting}
      labelledBy="event-modal-title"
      onClose={onClose}
      maxWidthClass="max-w-xl"
      backdropClassName="p-4 overflow-y-auto"
      panelClassName="p-6 sm:p-8 my-8"
    >
      <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <h2 id="event-modal-title" className="text-xl font-bold text-ink">
          {isEdit ? 'Edit Event' : 'Create Event'}
        </h2>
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

        {serverError ? (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-700"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{serverError}</span>
          </div>
        ) : null}

        <form onSubmit={handleSubmit(handleFormSubmit)} noValidate className="mt-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField
              id="event-code"
              label="Event code"
              placeholder="CONF-2026-01"
              error={errors.eventCode?.message}
              {...register('eventCode')}
            />
            <FormField
              id="event-category"
              label="Category"
              placeholder="Conference"
              error={errors.category?.message}
              {...register('category')}
            />
          </div>

          <FormField
            id="event-name"
            label="Event name"
            placeholder="Systems Architecture Summit"
            error={errors.name?.message}
            {...register('name')}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField
              id="event-venue"
              label="Venue"
              placeholder="Bengaluru Convention Center"
              error={errors.venue?.message}
              {...register('venue')}
            />
            <FormField
              id="event-date"
              label="Date & time"
              type="datetime-local"
              error={errors.eventDate?.message}
              {...register('eventDate')}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField
              id="event-price"
              label="Ticket price (USD)"
              type="number"
              step="0.01"
              min="0"
              error={errors.ticketPrice?.message}
              {...register('ticketPrice')}
            />
            <FormField
              id="event-seats"
              label="Total seats"
              type="number"
              min="1"
              step="1"
              error={errors.totalSeats?.message}
              {...register('totalSeats')}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="event-description" className="block text-sm font-medium text-ink">
              Description (optional)
            </label>
            <textarea
              id="event-description"
              rows={3}
              placeholder="Event highlights, schedule, and venue notes..."
              className="w-full rounded-lg border border-slate-300 hover:border-slate-400 bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-subtle shadow-sm"
              {...register('description')}
            />
            {errors.description?.message ? (
              <p role="alert" className="text-xs font-medium text-rose-600">
                {errors.description.message}
              </p>
            ) : null}
          </div>

          <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-200">
            <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Saving...
                </>
              ) : isEdit ? (
                'Save changes'
              ) : (
                'Create event'
              )}
            </Button>
          </div>
        </form>
    </ModalDialog>
  );
}
