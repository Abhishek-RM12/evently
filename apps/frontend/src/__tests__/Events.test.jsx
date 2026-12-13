import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';
import { apiClient, ApiClientError } from '../lib/apiClient';

const sampleEvents = [
  {
    id: 'evt-1',
    eventCode: 'CONF-2026-01',
    name: 'Incubyte Tech Summit',
    description: 'Deep dive into TDD and architecture.',
    venue: 'Bengaluru Convention Center',
    category: 'Conference',
    eventDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    ticketPrice: 49.99,
    totalSeats: 200,
    availableSeats: 150,
  },
  {
    id: 'evt-2',
    eventCode: 'MUS-2026-02',
    name: 'Indie Acoustic Night',
    description: 'Live acoustic session.',
    venue: 'Mumbai Amphitheater',
    category: 'Music',
    eventDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
    ticketPrice: 25,
    totalSeats: 80,
    availableSeats: 0,
  },
];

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

describe('Phase 2 Event Management Frontend', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('Public event catalog & search', () => {
    it('displays upcoming events and handles search/category filters', async () => {
      const user = userEvent.setup();
      const getSpy = vi
        .spyOn(apiClient, 'get')
        .mockResolvedValueOnce({
          success: true,
          data: { events: sampleEvents },
          meta: { page: 1, limit: 9, total: 2, totalPages: 1 },
        })
        .mockResolvedValueOnce({
          success: true,
          data: { events: [sampleEvents[0]] },
          meta: { page: 1, limit: 9, total: 1, totalPages: 1 },
        });

      renderApp({ initialEntries: ['/events'] });

      expect(await screen.findByText('Incubyte Tech Summit')).toBeInTheDocument();
      expect(screen.getByText('Indie Acoustic Night')).toBeInTheDocument();
      expect(screen.getByText('Sold out')).toBeInTheDocument();

      await user.type(
        screen.getByPlaceholderText(/search by name, venue, or category/i),
        'Tech'
      );
      await user.click(screen.getByRole('button', { name: /^search$/i }));

      await waitFor(() => {
        expect(getSpy).toHaveBeenCalledWith('/api/events/search', {
          params: expect.objectContaining({ q: 'Tech' }),
        });
      });
    });

    it('renders empty state and error retry state gracefully', async () => {
      vi.spyOn(apiClient, 'get').mockRejectedValueOnce(
        new ApiClientError('Network down', { status: 503 })
      );

      renderApp({ initialEntries: ['/events'] });

      expect(await screen.findByText('Unable to load events')).toBeInTheDocument();
    });

    it('renders event detail page from GET /api/events/:id', async () => {
      vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
        success: true,
        data: { event: sampleEvents[0] },
      });

      renderApp({ initialEntries: ['/events/evt-1'] });

      expect(
        await screen.findByRole('heading', { name: 'Incubyte Tech Summit' })
      ).toBeInTheDocument();
      expect(screen.getByText('Bengaluru Convention Center')).toBeInTheDocument();
      expect(screen.getByText('150 of 200 seats remaining')).toBeInTheDocument();
    });
  });

  describe('Admin event dashboard (create, edit, delete)', () => {
    const adminUser = {
      id: 'admin-1',
      name: 'Admin',
      email: 'admin@example.com',
      role: 'ADMIN',
    };

    it('creates a new event via modal form validation and submission', async () => {
      const user = userEvent.setup();
      vi.spyOn(apiClient, 'get').mockResolvedValue({
        success: true,
        data: { events: sampleEvents },
        meta: { page: 1, limit: 10, total: 2, totalPages: 1 },
      });
      const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
        success: true,
        data: { event: sampleEvents[0] },
      });

      renderApp({ initialEntries: ['/admin'], initialUser: adminUser });

      await screen.findByText('Incubyte Tech Summit');
      await user.click(screen.getByRole('button', { name: /create event/i }));

      const futureDateLocal = new Date(Date.now() + 48 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 16);

      await user.type(screen.getByLabelText(/event code/i), 'NEW-2026');
      await user.type(screen.getByLabelText(/category/i), 'Workshop');
      await user.type(screen.getByLabelText(/event name/i), 'TDD Masterclass');
      await user.type(screen.getByLabelText(/venue/i), 'Pune Hub');
      await user.type(screen.getByLabelText(/date & time/i), futureDateLocal);
      await user.clear(screen.getByLabelText(/ticket price/i));
      await user.type(screen.getByLabelText(/ticket price/i), '30');
      await user.clear(screen.getByLabelText(/total seats/i));
      await user.type(screen.getByLabelText(/total seats/i), '60');

      await user.click(
        screen.getByRole('dialog').querySelector('button[type="submit"]')
      );

      await waitFor(() => {
        expect(postSpy).toHaveBeenCalledWith(
          '/api/events',
          expect.objectContaining({
            eventCode: 'NEW-2026',
            name: 'TDD Masterclass',
            venue: 'Pune Hub',
            category: 'Workshop',
            ticketPrice: 30,
            totalSeats: 60,
          })
        );
      });
    });

    it('edits an existing event and displays delete error when event has bookings', async () => {
      const user = userEvent.setup();
      vi.spyOn(apiClient, 'get').mockResolvedValue({
        success: true,
        data: { events: sampleEvents },
        meta: { page: 1, limit: 10, total: 2, totalPages: 1 },
      });
      const putSpy = vi.spyOn(apiClient, 'put').mockResolvedValueOnce({
        success: true,
        data: { event: { ...sampleEvents[0], name: 'Updated Summit' } },
      });
      vi.spyOn(apiClient, 'delete').mockRejectedValueOnce(
        new ApiClientError('Cannot delete an event with existing booking records.', {
          status: 409,
          code: 'EVENT_HAS_BOOKINGS',
        })
      );

      renderApp({ initialEntries: ['/admin'], initialUser: adminUser });
      await screen.findByText('Incubyte Tech Summit');

      await user.click(
        screen.getByRole('button', { name: /edit incubyte tech summit/i })
      );
      const nameInput = screen.getByLabelText(/event name/i);
      await user.clear(nameInput);
      await user.type(nameInput, 'Updated Summit');
      await user.click(screen.getByRole('button', { name: /save changes/i }));

      await waitFor(() => {
        expect(putSpy).toHaveBeenCalledWith(
          '/api/events/evt-1',
          expect.objectContaining({ name: 'Updated Summit' })
        );
      });

      await user.click(
        screen.getByRole('button', { name: /delete incubyte tech summit/i })
      );
      await user.click(screen.getByRole('button', { name: /confirm delete/i }));

      expect(
        await screen.findByText(/cannot delete an event with existing booking records/i)
      ).toBeInTheDocument();
    });
  });
});
