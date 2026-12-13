import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';
import { apiClient, ApiClientError } from '../lib/apiClient';

const futureIso = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
const pastIso = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();

const memberUser = {
  id: 'user-member-1',
  name: 'Alex Member',
  email: 'member@example.com',
  role: 'MEMBER',
};

const adminUser = {
  id: 'user-admin-1',
  name: 'Admin User',
  email: 'admin@example.com',
  role: 'ADMIN',
};

const activeEvent = {
  id: 'evt-1',
  eventCode: 'CONF-2026-01',
  name: 'Incubyte Tech Summit',
  description: 'Deep dive into TDD and architecture.',
  venue: 'Bengaluru Convention Center',
  category: 'Conference',
  eventDate: futureIso,
  ticketPrice: 49.99,
  totalSeats: 100,
  availableSeats: 5,
};

const pastEvent = {
  ...activeEvent,
  id: 'evt-past',
  eventCode: 'PAST-2026-01',
  name: 'Past Architecture Forum',
  eventDate: pastIso,
};

const confirmedBooking = {
  id: 'bkg-1',
  userId: memberUser.id,
  eventId: activeEvent.id,
  quantity: 2,
  unitPriceSnapshot: 49.99,
  totalAmount: 99.98,
  status: 'CONFIRMED',
  bookedAt: new Date(Date.now() - 3600 * 1000).toISOString(),
  cancelledAt: null,
  event: activeEvent,
};

const cancelledBooking = {
  id: 'bkg-2',
  userId: memberUser.id,
  eventId: 'evt-2',
  quantity: 1,
  unitPriceSnapshot: 25,
  totalAmount: 25,
  status: 'CANCELLED',
  bookedAt: new Date(Date.now() - 7200 * 1000).toISOString(),
  cancelledAt: new Date(Date.now() - 1800 * 1000).toISOString(),
  event: {
    id: 'evt-2',
    eventCode: 'MUS-2026-02',
    name: 'Indie Acoustic Night',
    venue: 'Mumbai Amphitheater',
    category: 'Music',
    eventDate: futureIso,
    ticketPrice: 25,
    totalSeats: 80,
    availableSeats: 60,
  },
};

function renderApp({ initialEntries = ['/events/evt-1'], initialUser = null } = {}) {
  const testQueryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={testQueryClient}>
      <AuthProvider initialUser={initialUser}>
        <MemoryRouter initialEntries={initialEntries}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}

describe('Phase 3B Frontend Booking, Confirmation, Cancellation & Admin Seats', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('Event Booking Panel & Validation', () => {
    it('validates ticket quantity bounds (zero, decimal, and exceeding availability)', async () => {
      const user = userEvent.setup();
      vi.spyOn(apiClient, 'get').mockResolvedValue({
        success: true,
        data: { event: activeEvent },
      });

      renderApp({ initialEntries: ['/events/evt-1'], initialUser: memberUser });

      const qtyInput = await screen.findByLabelText(/number of tickets/i);
      const submitBtn = screen.getByRole('button', { name: /book tickets/i });

      await user.clear(qtyInput);
      await user.type(qtyInput, '0');
      expect(await screen.findByText(/select at least 1 ticket/i)).toBeInTheDocument();
      expect(submitBtn).toBeDisabled();

      await user.clear(qtyInput);
      await user.type(qtyInput, '2.5');
      expect(
        await screen.findByText(/ticket quantity must be a whole number/i)
      ).toBeInTheDocument();
      expect(submitBtn).toBeDisabled();

      await user.clear(qtyInput);
      await user.type(qtyInput, '9');
      expect(
        await screen.findByText(/only 5 seats are currently available/i)
      ).toBeInTheDocument();
      expect(submitBtn).toBeDisabled();

      await user.clear(qtyInput);
      await user.type(qtyInput, '2');
      expect(submitBtn).toBeEnabled();
    });

    it('submits confirmed booking and displays authoritative backend receipt details', async () => {
      const user = userEvent.setup();
      vi.spyOn(apiClient, 'get').mockResolvedValue({
        success: true,
        data: { event: activeEvent },
      });

      const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
        success: true,
        message: 'Tickets booked successfully',
        data: {
          booking: {
            id: 'bkg-confirmed-99',
            userId: memberUser.id,
            eventId: activeEvent.id,
            quantity: 3,
            unitPriceSnapshot: 49.99,
            totalAmount: 149.97,
            status: 'CONFIRMED',
            bookedAt: new Date().toISOString(),
            cancelledAt: null,
            event: activeEvent,
          },
        },
      });

      renderApp({ initialEntries: ['/events/evt-1'], initialUser: memberUser });

      const increaseBtn = await screen.findByRole('button', {
        name: /increase ticket quantity/i,
      });
      await user.click(increaseBtn);
      await user.click(increaseBtn);

      await user.click(screen.getByRole('button', { name: /book tickets/i }));
      expect(
        await screen.findByText(/confirm booking for 3 tickets\?/i)
      ).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: /confirm booking/i }));

      await waitFor(() => {
        expect(postSpy).toHaveBeenCalledWith('/api/events/evt-1/book', {
          tickets: 3,
        });
      });

      expect(await screen.findByText(/your tickets are reserved/i)).toBeInTheDocument();
      expect(screen.getByText('bkg-confirmed-99')).toBeInTheDocument();
      expect(screen.getByText('$149.97')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /view my bookings/i })).toHaveAttribute(
        'href',
        '/bookings'
      );
    });

    it('handles INSUFFICIENT_SEATS error and refreshes event availability', async () => {
      const user = userEvent.setup();
      const getSpy = vi
        .spyOn(apiClient, 'get')
        .mockResolvedValueOnce({
          success: true,
          data: { event: activeEvent },
        })
        .mockResolvedValueOnce({
          success: true,
          data: { event: { ...activeEvent, availableSeats: 1 } },
        });

      vi.spyOn(apiClient, 'post').mockRejectedValueOnce(
        new ApiClientError('Only 1 seat remains available', {
          status: 409,
          code: 'INSUFFICIENT_SEATS',
        })
      );

      renderApp({ initialEntries: ['/events/evt-1'], initialUser: memberUser });

      const increaseBtn = await screen.findByRole('button', {
        name: /increase ticket quantity/i,
      });
      await user.click(increaseBtn);
      await user.click(screen.getByRole('button', { name: /book tickets/i }));
      await user.click(screen.getByRole('button', { name: /confirm booking/i }));

      expect(
        await screen.findByText(/only 1 seat remains available/i)
      ).toBeInTheDocument();

      await waitFor(() => {
        expect(getSpy).toHaveBeenCalledTimes(2);
      });
      expect(await screen.findByText(/1 available/i)).toBeInTheDocument();
    });

    it('disables booking for events that have already started', async () => {
      vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
        success: true,
        data: { event: pastEvent },
      });

      renderApp({ initialEntries: ['/events/evt-past'], initialUser: memberUser });

      expect(await screen.findByText(/booking closed/i)).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: /event already started/i })
      ).toBeDisabled();
    });

    it('directs unauthenticated guests to login before booking', async () => {
      vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
        success: true,
        data: { event: activeEvent },
      });

      renderApp({ initialEntries: ['/events/evt-1'], initialUser: null });

      const signInLink = await screen.findByRole('link', { name: /sign in to book/i });
      expect(signInLink).toHaveAttribute('href', '/login');
      expect(screen.queryByRole('button', { name: /book tickets/i })).not.toBeInTheDocument();
    });
  });

  describe('Role-Based Booking Access', () => {
    it('prevents ADMIN from placing bookings and restricts /bookings to MEMBER', async () => {
      vi.spyOn(apiClient, 'get').mockResolvedValue({
        success: true,
        data: { event: activeEvent, events: [activeEvent] },
        meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
      });

      renderApp({ initialEntries: ['/events/evt-1'], initialUser: adminUser });
      expect(await screen.findByText(/member-only booking/i)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /book tickets/i })).not.toBeInTheDocument();
    });

    it('renders Access denied view when ADMIN navigates directly to /bookings', async () => {
      const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue({
        success: true,
        data: { bookings: [] },
        meta: { page: 1, limit: 10, total: 0, totalPages: 1 },
      });

      renderApp({ initialEntries: ['/bookings'], initialUser: adminUser });

      expect(
        await screen.findByRole('heading', { name: /access denied/i })
      ).toBeInTheDocument();
      expect(
        screen.getByText(/your account role \(admin\) does not have permission to view this page/i)
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('heading', { name: /my bookings/i })
      ).not.toBeInTheDocument();
      expect(screen.queryByText(/loading your bookings/i)).not.toBeInTheDocument();
      expect(getSpy).not.toHaveBeenCalledWith('/api/bookings/me', expect.anything());
    });
  });

  describe('My Bookings, History, States, Pagination & Cancellation', () => {
    it('displays loading state cleanly while fetching bookings', () => {
      vi.spyOn(apiClient, 'get').mockImplementation(() => new Promise(() => {}));

      renderApp({ initialEntries: ['/bookings'], initialUser: memberUser });
      expect(screen.getByText(/loading your bookings/i)).toBeInTheDocument();
    });

    it('displays empty state cleanly when member has no bookings', async () => {
      vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
        success: true,
        data: { bookings: [] },
        meta: { page: 1, limit: 10, total: 0, totalPages: 1 },
      });

      renderApp({ initialEntries: ['/bookings'], initialUser: memberUser });

      expect(await screen.findByText(/no bookings yet/i)).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /browse events/i })).toHaveAttribute(
        'href',
        '/events'
      );
    });

    it('displays error state and retries fetching bookings', async () => {
      const user = userEvent.setup();
      const getSpy = vi
        .spyOn(apiClient, 'get')
        .mockRejectedValueOnce(new ApiClientError('Server unavailable', { status: 503 }))
        .mockResolvedValueOnce({
          success: true,
          data: { bookings: [confirmedBooking] },
          meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
        });

      renderApp({ initialEntries: ['/bookings'], initialUser: memberUser });

      expect(await screen.findByText(/unable to load bookings/i)).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: /retry/i }));

      expect(await screen.findByText('Incubyte Tech Summit')).toBeInTheDocument();
      expect(getSpy).toHaveBeenCalledTimes(2);
    });

    it('displays both confirmed and cancelled bookings in booking history', async () => {
      vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
        success: true,
        data: { bookings: [confirmedBooking, cancelledBooking] },
        meta: { page: 1, limit: 10, total: 2, totalPages: 1 },
      });

      renderApp({ initialEntries: ['/bookings'], initialUser: memberUser });

      expect(await screen.findByText('Incubyte Tech Summit')).toBeInTheDocument();
      expect(screen.getByText('Indie Acoustic Night')).toBeInTheDocument();
      expect(screen.getByText('CONFIRMED')).toBeInTheDocument();
      expect(screen.getByText('CANCELLED')).toBeInTheDocument();
      expect(screen.getByText('$99.98')).toBeInTheDocument();
      expect(screen.getByText('$25.00')).toBeInTheDocument();
      expect(screen.getAllByRole('button', { name: /cancel booking/i })).toHaveLength(1);
    });

    it('supports pagination across booking history pages', async () => {
      const user = userEvent.setup();
      const getSpy = vi
        .spyOn(apiClient, 'get')
        .mockResolvedValueOnce({
          success: true,
          data: { bookings: [confirmedBooking] },
          meta: { page: 1, limit: 10, total: 12, totalPages: 2 },
        })
        .mockResolvedValueOnce({
          success: true,
          data: { bookings: [cancelledBooking] },
          meta: { page: 2, limit: 10, total: 12, totalPages: 2 },
        });

      renderApp({ initialEntries: ['/bookings'], initialUser: memberUser });

      expect(await screen.findByText('Incubyte Tech Summit')).toBeInTheDocument();
      expect(
        screen.getByText(
          (_, node) =>
            node?.tagName === 'P' && /page 1 of 2/i.test(node.textContent || '')
        )
      ).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: /next/i }));

      await waitFor(() => {
        expect(getSpy).toHaveBeenLastCalledWith('/api/bookings/me', {
          params: expect.objectContaining({ page: 2, limit: 10 }),
        });
      });
      expect(await screen.findByText('Indie Acoustic Night')).toBeInTheDocument();
    });

    it('opens cancellation confirmation modal and updates booking upon confirmation', async () => {
      const user = userEvent.setup();
      const updatedCancelled = {
        ...confirmedBooking,
        status: 'CANCELLED',
        cancelledAt: new Date().toISOString(),
      };

      vi.spyOn(apiClient, 'get')
        .mockResolvedValueOnce({
          success: true,
          data: { bookings: [confirmedBooking] },
          meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
        })
        .mockResolvedValueOnce({
          success: true,
          data: { bookings: [updatedCancelled] },
          meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
        });

      const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
        success: true,
        message: 'Booking cancelled',
        data: { booking: updatedCancelled },
      });

      renderApp({ initialEntries: ['/bookings'], initialUser: memberUser });

      await user.click(await screen.findByRole('button', { name: /cancel booking/i }));

      const dialog = await screen.findByRole('dialog');
      expect(within(dialog).getByText(/cancel this booking\?/i)).toBeInTheDocument();
      expect(
        within(dialog).getByText(/cancellation is permitted only before the event starts/i)
      ).toBeInTheDocument();

      await user.click(
        within(dialog).getByRole('button', { name: /confirm cancellation/i })
      );

      await waitFor(() => {
        expect(postSpy).toHaveBeenCalledWith('/api/bookings/bkg-1/cancel');
      });

      expect(
        await screen.findByText(/has been cancelled and its seats have been restored/i)
      ).toBeInTheDocument();
      expect(await screen.findByText('CANCELLED')).toBeInTheDocument();
    });

    it('surfaces BOOKING_ALREADY_CANCELLED error inside the cancellation modal', async () => {
      const user = userEvent.setup();
      vi.spyOn(apiClient, 'get').mockResolvedValue({
        success: true,
        data: { bookings: [confirmedBooking] },
        meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
      });
      vi.spyOn(apiClient, 'post').mockRejectedValueOnce(
        new ApiClientError('This booking has already been cancelled', {
          status: 409,
          code: 'BOOKING_ALREADY_CANCELLED',
        })
      );

      renderApp({ initialEntries: ['/bookings'], initialUser: memberUser });

      await user.click(await screen.findByRole('button', { name: /cancel booking/i }));
      const dialog = await screen.findByRole('dialog');
      await user.click(
        within(dialog).getByRole('button', { name: /confirm cancellation/i })
      );

      expect(
        await within(dialog).findByText(/this booking has already been cancelled/i)
      ).toBeInTheDocument();
    });

    it('surfaces EVENT_ALREADY_STARTED error on cancellation attempt and hides cancel for past bookings', async () => {
      const user = userEvent.setup();
      const pastConfirmedBooking = {
        ...confirmedBooking,
        id: 'bkg-past-1',
        event: pastEvent,
      };

      vi.spyOn(apiClient, 'get')
        .mockResolvedValueOnce({
          success: true,
          data: { bookings: [confirmedBooking, pastConfirmedBooking] },
          meta: { page: 1, limit: 10, total: 2, totalPages: 1 },
        })
        .mockResolvedValue({
          success: true,
          data: { bookings: [confirmedBooking, pastConfirmedBooking] },
          meta: { page: 1, limit: 10, total: 2, totalPages: 1 },
        });

      vi.spyOn(apiClient, 'post').mockRejectedValueOnce(
        new ApiClientError('Cannot cancel booking after the event has started', {
          status: 409,
          code: 'EVENT_ALREADY_STARTED',
        })
      );

      renderApp({ initialEntries: ['/bookings'], initialUser: memberUser });

      expect(await screen.findByText('Event started')).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: /cancel booking/i }));
      const dialog = await screen.findByRole('dialog');
      await user.click(
        within(dialog).getByRole('button', { name: /confirm cancellation/i })
      );

      expect(
        await within(dialog).findByText(
          /cannot cancel booking after the event has started/i
        )
      ).toBeInTheDocument();
    });
  });

  describe('Admin Seat Addition', () => {
    it('allows ADMIN to add seats via AddSeatsModal and validates positive integer input', async () => {
      const user = userEvent.setup();
      const updatedEvent = {
        ...activeEvent,
        totalSeats: 150,
        availableSeats: 55,
      };

      vi.spyOn(apiClient, 'get')
        .mockResolvedValueOnce({
          success: true,
          data: { events: [activeEvent] },
          meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
        })
        .mockResolvedValueOnce({
          success: true,
          data: { events: [updatedEvent] },
          meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
        });

      const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
        success: true,
        message: 'Seats added successfully',
        data: { event: updatedEvent },
      });

      renderApp({ initialEntries: ['/admin'], initialUser: adminUser });

      const addSeatsBtn = await screen.findByRole('button', {
        name: /add seats to incubyte tech summit/i,
      });
      await user.click(addSeatsBtn);

      const dialog = await screen.findByRole('dialog');
      const input = within(dialog).getByLabelText(/additional seats to add/i);

      fireEvent.change(input, { target: { value: '0' } });
      expect(
        await within(dialog).findByText(/enter a whole number of at least 1 seat/i)
      ).toBeInTheDocument();

      fireEvent.change(input, { target: { value: '50' } });
      await user.click(within(dialog).getByRole('button', { name: /add 50 seats/i }));

      await waitFor(() => {
        expect(postSpy).toHaveBeenCalledWith('/api/events/evt-1/add-seats', {
          seats: 50,
        });
      });

      expect(
        await screen.findByText(/capacity updated for "incubyte tech summit": 55 available \/ 150 total seats/i)
      ).toBeInTheDocument();
    });
  });
});
