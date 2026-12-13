import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarPlus, CheckCircle2, Pencil, Plus, PlusCircle, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  addEventSeatsRequest,
  createEventRequest,
  deleteEventRequest,
  fetchEventsRequest,
  updateEventRequest,
} from '../lib/eventsApi';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { LoadingState } from '../components/common/LoadingState';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorState } from '../components/common/ErrorState';
import { Pagination } from '../components/common/Pagination';
import { AddSeatsModal } from '../components/events/AddSeatsModal';
import { EventFormModal } from '../components/events/EventFormModal';
import { DeleteEventModal } from '../components/events/DeleteEventModal';
import { formatCurrency, formatEventDateTime } from '../utils/formatters';

export function AdminDashboardPage() {
  const { user, executeSessionQuery } = useAuth();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [deletingEvent, setDeletingEvent] = useState(null);
  const [deleteError, setDeleteError] = useState(null);
  const [addingSeatsEvent, setAddingSeatsEvent] = useState(null);
  const [addSeatsError, setAddSeatsError] = useState(null);
  const [adminBanner, setAdminBanner] = useState(null);

  const activeUserId = user?.id ?? null;

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-events', activeUserId, { page }],
    enabled: Boolean(activeUserId),
    queryFn: () =>
      executeSessionQuery(() =>
        fetchEventsRequest({
          page,
          limit: 10,
          includePast: 'true',
          sortBy: 'eventDate',
          sortOrder: 'asc',
        })
      ),
  });

  const createMutation = useMutation({
    mutationFn: (payload) => createEventRequest(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-events'] });
      queryClient.invalidateQueries({ queryKey: ['events'] });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }) => updateEventRequest(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-events'] });
      queryClient.invalidateQueries({ queryKey: ['events'] });
      queryClient.invalidateQueries({ queryKey: ['event-detail'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => deleteEventRequest(id),
    onSuccess: () => {
      setDeletingEvent(null);
      setDeleteError(null);
      queryClient.invalidateQueries({ queryKey: ['admin-events'] });
      queryClient.invalidateQueries({ queryKey: ['events'] });
    },
    onError: (err) => {
      setDeleteError(err?.message || 'Unable to delete event.');
    },
  });

  const addSeatsMutation = useMutation({
    mutationFn: ({ id, seats }) => addEventSeatsRequest(id, seats),
    onSuccess: (response) => {
      const updated = response?.data?.event;
      setAddingSeatsEvent(null);
      setAddSeatsError(null);
      setAdminBanner(
        updated
          ? `Capacity updated for "${updated.name}": ${updated.availableSeats} available / ${updated.totalSeats} total seats.`
          : 'Seats added successfully.'
      );
      queryClient.invalidateQueries({ queryKey: ['admin-events'] });
      queryClient.invalidateQueries({ queryKey: ['events'] });
      queryClient.invalidateQueries({ queryKey: ['event-detail'] });
    },
    onError: (err) => {
      setAddSeatsError(err?.message || 'Unable to add seats.');
    },
  });

  const events = data?.data?.events || [];
  const meta = data?.meta || { page: 1, totalPages: 1, total: 0 };

  const openCreateModal = () => {
    setEditingEvent(null);
    setFormModalOpen(true);
  };

  const openEditModal = (event) => {
    setEditingEvent(event);
    setFormModalOpen(true);
  };

  const handleSaveEvent = async (payload) => {
    if (editingEvent) {
      await updateMutation.mutateAsync({ id: editingEvent.id, payload });
    } else {
      await createMutation.mutateAsync(payload);
    }
  };

  return (
    <div className="space-y-6 min-w-0">
      <Card className="p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <Badge tone="success">Admin Console</Badge>
            <h1 className="text-2xl font-bold text-ink">Event Management</h1>
            <p className="text-sm text-ink-muted">
              Create, update, and manage event schedules and capacities ({user?.email}).
            </p>
          </div>
          <Button onClick={openCreateModal}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create event
          </Button>
        </div>
      </Card>

      {adminBanner ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{adminBanner}</span>
        </div>
      ) : null}

      {isLoading ? (
        <LoadingState label="Loading event inventory..." />
      ) : isError ? (
        <ErrorState
          title="Unable to load admin events"
          message={error?.message || 'Could not fetch event inventory.'}
          onRetry={() => refetch()}
        />
      ) : events.length === 0 ? (
        <EmptyState
          icon={CalendarPlus}
          title="No events created yet"
          description="Create your first event to publish it to the public catalog."
          action={
            <Button size="sm" onClick={openCreateModal}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create event
            </Button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto w-full">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-ink-subtle">
                  <th className="px-5 py-3.5">Event</th>
                  <th className="px-5 py-3.5">Category</th>
                  <th className="px-5 py-3.5">Date &amp; Venue</th>
                  <th className="px-5 py-3.5">Price</th>
                  <th className="px-5 py-3.5">Seats</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {events.map((event) => (
                  <tr key={event.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-4 min-w-[180px]">
                      <p className="font-semibold text-ink">{event.name}</p>
                      <p className="text-xs text-ink-subtle">{event.eventCode}</p>
                    </td>
                    <td className="px-5 py-4">
                      <Badge tone="brand">{event.category}</Badge>
                    </td>
                    <td className="px-5 py-4">
                      <p className="text-ink whitespace-nowrap">
                        {formatEventDateTime(event.eventDate)}
                      </p>
                      <p className="text-xs text-ink-muted">{event.venue}</p>
                    </td>
                    <td className="px-5 py-4 font-semibold text-ink whitespace-nowrap tabular-nums">
                      {formatCurrency(event.ticketPrice)}
                    </td>
                    <td className="px-5 py-4 text-ink-muted whitespace-nowrap tabular-nums">
                      {event.availableSeats} / {event.totalSeats}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          aria-label={`Add seats to ${event.name}`}
                          onClick={() => {
                            setAddSeatsError(null);
                            setAdminBanner(null);
                            setAddingSeatsEvent(event);
                          }}
                        >
                          <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          Add seats
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          aria-label={`Edit ${event.name}`}
                          onClick={() => openEditModal(event)}
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          Edit
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          aria-label={`Delete ${event.name}`}
                          onClick={() => {
                            setDeleteError(null);
                            setAdminBanner(null);
                            setDeletingEvent(event);
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="px-5 py-4 border-t border-slate-200">
            <Pagination
              page={meta.page}
              totalPages={meta.totalPages}
              total={meta.total}
              onPageChange={setPage}
            />
          </div>
        </Card>
      )}

      <EventFormModal
        isOpen={formModalOpen}
        event={editingEvent}
        onClose={() => setFormModalOpen(false)}
        onSubmitEvent={handleSaveEvent}
      />

      <DeleteEventModal
        event={deletingEvent}
        isDeleting={deleteMutation.isPending}
        errorMessage={deleteError}
        onCancel={() => {
          setDeletingEvent(null);
          setDeleteError(null);
        }}
        onConfirm={() => deleteMutation.mutate(deletingEvent.id)}
      />

      <AddSeatsModal
        event={addingSeatsEvent}
        isSubmitting={addSeatsMutation.isPending}
        errorMessage={addSeatsError}
        onClose={() => {
          setAddingSeatsEvent(null);
          setAddSeatsError(null);
        }}
        onConfirm={(seats) =>
          addSeatsMutation.mutate({ id: addingSeatsEvent.id, seats })
        }
      />
    </div>
  );
}
