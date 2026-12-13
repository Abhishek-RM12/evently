import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';
import { CancelBookingModal } from '../components/bookings/CancelBookingModal';
import { AddSeatsModal } from '../components/events/AddSeatsModal';
import { EventFormModal } from '../components/events/EventFormModal';
import { DeleteEventModal } from '../components/events/DeleteEventModal';
import { apiClient } from '../lib/apiClient';

const futureIso = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

const memberUser = {
  id: 'member-a11y-1',
  name: 'A11y Member',
  email: 'a11y.member@example.com',
  role: 'MEMBER',
};

const adminUser = {
  id: 'admin-a11y-1',
  name: 'A11y Admin',
  email: 'a11y.admin@example.com',
  role: 'ADMIN',
};

const sampleEvent = {
  id: 'evt-a11y-1',
  eventCode: 'A11Y-2027',
  name: 'Accessible Architecture Conf',
  description: 'Keyboard and screen reader engineering.',
  venue: 'Bengaluru Hall',
  category: 'Conference',
  eventDate: futureIso,
  ticketPrice: 50,
  totalSeats: 100,
  availableSeats: 80,
};

const sampleBooking = {
  id: 'bkg-a11y-1',
  userId: memberUser.id,
  eventId: sampleEvent.id,
  quantity: 2,
  unitPriceSnapshot: 50,
  totalAmount: 100,
  status: 'CONFIRMED',
  bookedAt: new Date(Date.now() - 3600 * 1000).toISOString(),
  cancelledAt: null,
  event: sampleEvent,
};

function renderApp({ initialEntries = ['/events'], initialUser = null } = {}) {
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

describe('Phase 4 Stage 2D — Modal Accessibility & Responsive UI Hardening (AUD-L3 & AUD-L4)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('AUD-L3: Modal keyboard accessibility, Escape handling & focus containment', () => {
    it('closes CancelBookingModal on Escape when idle, and ignores Escape while cancelling', async () => {
      const user = userEvent.setup();
      const onClose = vi.fn();

      const { rerender } = render(
        <CancelBookingModal
          booking={sampleBooking}
          isCancelling={false}
          errorMessage={null}
          onClose={onClose}
          onConfirm={vi.fn()}
        />
      );

      const dialog = screen.getByRole('dialog', { name: /cancel this booking\?/i });
      expect(dialog).toHaveAttribute('aria-modal', 'true');

      await user.keyboard('{Escape}');
      expect(onClose).toHaveBeenCalledTimes(1);

      onClose.mockClear();
      rerender(
        <CancelBookingModal
          booking={sampleBooking}
          isCancelling={true}
          errorMessage={null}
          onClose={onClose}
          onConfirm={vi.fn()}
        />
      );

      await user.keyboard('{Escape}');
      expect(onClose).not.toHaveBeenCalled();
    });

    it('closes AddSeatsModal, EventFormModal, and DeleteEventModal on Escape when not submitting', async () => {
      const user = userEvent.setup();

      const onCloseSeats = vi.fn();
      const { unmount: unmountSeats } = render(
        <AddSeatsModal
          event={sampleEvent}
          isSubmitting={false}
          errorMessage={null}
          onClose={onCloseSeats}
          onConfirm={vi.fn()}
        />
      );
      expect(screen.getByRole('dialog', { name: /add seats/i })).toHaveAttribute(
        'aria-modal',
        'true'
      );
      await user.keyboard('{Escape}');
      expect(onCloseSeats).toHaveBeenCalledTimes(1);
      unmountSeats();

      const onCloseForm = vi.fn();
      const { unmount: unmountForm } = render(
        <EventFormModal
          isOpen={true}
          event={null}
          onClose={onCloseForm}
          onSubmitEvent={vi.fn()}
        />
      );
      expect(screen.getByRole('dialog', { name: /create event/i })).toHaveAttribute(
        'aria-modal',
        'true'
      );
      await user.keyboard('{Escape}');
      expect(onCloseForm).toHaveBeenCalledTimes(1);
      unmountForm();

      const onCancelDelete = vi.fn();
      render(
        <DeleteEventModal
          event={sampleEvent}
          isDeleting={false}
          errorMessage={null}
          onCancel={onCancelDelete}
          onConfirm={vi.fn()}
        />
      );
      expect(screen.getByRole('dialog', { name: /delete event\?/i })).toHaveAttribute(
        'aria-modal',
        'true'
      );
      await user.keyboard('{Escape}');
      expect(onCancelDelete).toHaveBeenCalledTimes(1);
    });

    it('moves focus inside CancelBookingModal on open, traps Tab/Shift+Tab focus, and restores focus to trigger on close', async () => {
      const user = userEvent.setup();
      vi.spyOn(apiClient, 'get').mockResolvedValue({
        success: true,
        data: { bookings: [sampleBooking] },
        meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
      });

      renderApp({ initialEntries: ['/bookings'], initialUser: memberUser });

      const cancelTrigger = await screen.findByRole('button', { name: /cancel booking/i });
      cancelTrigger.focus();
      expect(document.activeElement).toBe(cancelTrigger);

      await user.click(cancelTrigger);

      const dialog = await screen.findByRole('dialog', { name: /cancel this booking\?/i });
      await waitFor(() => {
        expect(dialog.contains(document.activeElement)).toBe(true);
      });

      // Tab forward across dialog controls and verify focus never leaves dialog
      for (let i = 0; i < 6; i += 1) {
        await user.tab();
        expect(dialog.contains(document.activeElement)).toBe(true);
      }

      // Shift+Tab backward and verify focus wraps inside dialog
      for (let i = 0; i < 6; i += 1) {
        await user.tab({ shift: true });
        expect(dialog.contains(document.activeElement)).toBe(true);
      }

      await user.keyboard('{Escape}');

      await waitFor(() => {
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        expect(document.activeElement).toBe(cancelTrigger);
      });
    });

    it('moves focus into AddSeatsModal on open and restores focus to the row Add seats button on Escape', async () => {
      const user = userEvent.setup();
      vi.spyOn(apiClient, 'get').mockResolvedValue({
        success: true,
        data: { events: [sampleEvent] },
        meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
      });

      renderApp({ initialEntries: ['/admin'], initialUser: adminUser });

      const addSeatsTrigger = await screen.findByRole('button', {
        name: /add seats to accessible architecture conf/i,
      });
      addSeatsTrigger.focus();
      await user.click(addSeatsTrigger);

      const dialog = await screen.findByRole('dialog', { name: /add seats/i });
      await waitFor(() => {
        expect(dialog.contains(document.activeElement)).toBe(true);
      });

      await user.keyboard('{Escape}');

      await waitFor(() => {
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        expect(document.activeElement).toBe(addSeatsTrigger);
      });
    });
  });

  describe('AUD-L4: Mobile navigation landmark, touch targets, heading hierarchy & admin table', () => {
    it('renders mobile drawer with a semantic navigation landmark and accessible open/close toggle', async () => {
      const user = userEvent.setup();
      vi.spyOn(apiClient, 'get').mockResolvedValue({
        success: true,
        data: { events: [sampleEvent] },
        meta: { page: 1, limit: 9, total: 1, totalPages: 1 },
      });

      renderApp({ initialEntries: ['/events'], initialUser: memberUser });

      const menuButton = screen.getByRole('button', { name: /open navigation menu/i });
      expect(menuButton).toHaveAttribute('aria-expanded', 'false');
      expect(menuButton.className).toMatch(/min-h-\[44px\]/);
      expect(menuButton.className).toMatch(/min-w-\[44px\]/);

      await user.click(menuButton);

      const closeButton = screen.getByRole('button', { name: /close navigation menu/i });
      expect(closeButton).toHaveAttribute('aria-expanded', 'true');

      const mobileNav = screen.getByRole('navigation', { name: /mobile navigation/i });
      expect(within(mobileNav).getByRole('link', { name: /events/i })).toHaveAttribute(
        'href',
        '/events'
      );
      expect(within(mobileNav).getByRole('link', { name: /my bookings/i })).toHaveAttribute(
        'href',
        '/bookings'
      );

      await user.click(closeButton);
      expect(screen.queryByRole('navigation', { name: /mobile navigation/i })).not.toBeInTheDocument();
    });

    it('uses sequential h1 -> h2 heading hierarchy on EventsPage without skipping heading levels', async () => {
      vi.spyOn(apiClient, 'get').mockResolvedValue({
        success: true,
        data: { events: [sampleEvent] },
        meta: { page: 1, limit: 9, total: 1, totalPages: 1 },
      });

      renderApp({ initialEntries: ['/events'] });

      expect(
        await screen.findByRole('heading', { level: 1, name: /upcoming events/i })
      ).toBeInTheDocument();
      expect(
        await screen.findByRole('heading', { level: 2, name: /accessible architecture conf/i })
      ).toBeInTheDocument();
      expect(screen.queryByRole('heading', { level: 3 })).not.toBeInTheDocument();
    });

    it('contains admin table inside an overflow-x-auto wrapper with non-wrapping date/price/seat cells', async () => {
      vi.spyOn(apiClient, 'get').mockResolvedValue({
        success: true,
        data: { events: [sampleEvent] },
        meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
      });

      renderApp({ initialEntries: ['/admin'], initialUser: adminUser });

      const table = await screen.findByRole('table');
      expect(table.parentElement).toHaveClass('overflow-x-auto', 'w-full');

      const seatCell = screen.getByText('80 / 100');
      expect(seatCell).toHaveClass('whitespace-nowrap');

      const priceCell = screen.getByText('$50.00');
      expect(priceCell).toHaveClass('whitespace-nowrap');

      const addSeatsBtn = screen.getByRole('button', {
        name: /add seats to accessible architecture conf/i,
      });
      expect(addSeatsBtn.className).toMatch(/min-h-\[44px\]/);
    });
  });
});
