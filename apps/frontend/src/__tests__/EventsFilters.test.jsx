import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';
import { apiClient } from '../lib/apiClient';

const page1Events = [
  {
    id: 'evt-1',
    eventCode: 'CONF-27-01',
    name: 'Cloud Architecture Summit',
    description: 'Distributed systems conference.',
    venue: 'Bengaluru Convention Center',
    category: 'Conference',
    eventDate: '2027-05-18T10:00:00.000Z',
    ticketPrice: 75,
    totalSeats: 200,
    availableSeats: 120,
  },
  {
    id: 'evt-2',
    eventCode: 'MUS-27-02',
    name: 'Indie Acoustic Night',
    description: 'Live acoustic session.',
    venue: 'Mumbai Amphitheater',
    category: 'Music',
    eventDate: '2027-06-10T18:00:00.000Z',
    ticketPrice: 25,
    totalSeats: 80,
    availableSeats: 40,
  },
];

function renderEventsPage(initialEntries = ['/events']) {
  const testQueryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={testQueryClient}>
      <AuthProvider initialUser={null}>
        <MemoryRouter initialEntries={initialEntries}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}

describe('Phase 4 Stage 2B — Event Date Range & Price Range Filters (AUD-M2)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('displays Date From, Date To, Minimum Price, and Maximum Price controls', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      success: true,
      data: { events: page1Events },
      meta: { page: 1, limit: 9, total: 2, totalPages: 1 },
    });

    renderEventsPage();

    expect(await screen.findByText('Cloud Architecture Summit')).toBeInTheDocument();
    expect(screen.getByLabelText(/date from/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/date to/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/min price/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/max price/i)).toBeInTheDocument();
  });

  it('sends dateFrom and dateTo when a valid date range is submitted and omits empty params', async () => {
    const user = userEvent.setup();
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue({
      success: true,
      data: { events: [page1Events[0]] },
      meta: { page: 1, limit: 9, total: 1, totalPages: 1 },
    });

    renderEventsPage();
    await screen.findByText('Cloud Architecture Summit');

    fireEvent.change(screen.getByLabelText(/date from/i), {
      target: { value: '2027-05-15' },
    });
    fireEvent.change(screen.getByLabelText(/date to/i), {
      target: { value: '2027-05-20' },
    });
    await user.click(screen.getByRole('button', { name: /^search$/i }));

    await waitFor(() => {
      expect(getSpy).toHaveBeenLastCalledWith('/api/events/search', {
        params: {
          page: 1,
          limit: 9,
          sortBy: 'eventDate',
          sortOrder: 'asc',
          dateFrom: '2027-05-15T00:00:00.000Z',
          dateTo: '2027-05-20T23:59:59.999Z',
        },
      });
    });
  });

  it('sends minPrice and maxPrice and combines them with search text, category, and date range', async () => {
    const user = userEvent.setup();
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue({
      success: true,
      data: { events: [page1Events[0]] },
      meta: { page: 1, limit: 9, total: 1, totalPages: 1 },
    });

    renderEventsPage();
    await screen.findByText('Cloud Architecture Summit');

    await user.type(
      screen.getByPlaceholderText(/search by name, venue, or category/i),
      'Architecture'
    );
    await user.selectOptions(screen.getByLabelText(/filter by category/i), 'Conference');
    fireEvent.change(screen.getByLabelText(/date from/i), {
      target: { value: '2027-05-01' },
    });
    fireEvent.change(screen.getByLabelText(/date to/i), {
      target: { value: '2027-05-31' },
    });
    await user.type(screen.getByLabelText(/min price/i), '50');
    await user.type(screen.getByLabelText(/max price/i), '100');
    await user.click(screen.getByRole('button', { name: /^search$/i }));

    await waitFor(() => {
      expect(getSpy).toHaveBeenLastCalledWith('/api/events/search', {
        params: {
          page: 1,
          limit: 9,
          sortBy: 'eventDate',
          sortOrder: 'asc',
          q: 'Architecture',
          category: 'Conference',
          dateFrom: '2027-05-01T00:00:00.000Z',
          dateTo: '2027-05-31T23:59:59.999Z',
          minPrice: 50,
          maxPrice: 100,
        },
      });
    });
  });

  it('clears all date and price filters cleanly and restores unfiltered /api/events', async () => {
    const user = userEvent.setup();
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue({
      success: true,
      data: { events: page1Events },
      meta: { page: 1, limit: 9, total: 2, totalPages: 1 },
    });

    renderEventsPage();
    await screen.findByText('Cloud Architecture Summit');

    await user.type(screen.getByLabelText(/min price/i), '10');
    await user.type(screen.getByLabelText(/max price/i), '80');
    fireEvent.change(screen.getByLabelText(/date from/i), {
      target: { value: '2027-05-01' },
    });
    await user.click(screen.getByRole('button', { name: /^search$/i }));

    await waitFor(() => {
      expect(getSpy).toHaveBeenLastCalledWith('/api/events/search', {
        params: expect.objectContaining({
          minPrice: 10,
          maxPrice: 80,
          dateFrom: '2027-05-01T00:00:00.000Z',
        }),
      });
    });

    await user.click(screen.getByRole('button', { name: /clear filters/i }));

    await waitFor(() => {
      expect(getSpy).toHaveBeenLastCalledWith('/api/events', {
        params: {
          page: 1,
          limit: 9,
          sortBy: 'eventDate',
          sortOrder: 'asc',
        },
      });
    });

    expect(screen.getByLabelText(/date from/i)).toHaveValue('');
    expect(screen.getByLabelText(/date to/i)).toHaveValue('');
    expect(screen.getByLabelText(/min price/i)).toHaveValue(null);
    expect(screen.getByLabelText(/max price/i)).toHaveValue(null);
  });

  it('rejects invalid date range (dateFrom > dateTo), invalid price range (minPrice > maxPrice), and negative prices without calling backend', async () => {
    const user = userEvent.setup();
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue({
      success: true,
      data: { events: page1Events },
      meta: { page: 1, limit: 9, total: 2, totalPages: 1 },
    });

    renderEventsPage();
    await screen.findByText('Cloud Architecture Summit');
    const initialCalls = getSpy.mock.calls.length;

    // Invalid date range: dateFrom > dateTo
    fireEvent.change(screen.getByLabelText(/date from/i), {
      target: { value: '2027-06-10' },
    });
    fireEvent.change(screen.getByLabelText(/date to/i), {
      target: { value: '2027-06-01' },
    });
    await user.click(screen.getByRole('button', { name: /^search$/i }));

    expect(
      await screen.findByText(/date from cannot be later than date to/i)
    ).toBeInTheDocument();
    expect(getSpy.mock.calls.length).toBe(initialCalls);

    // Fix dates, test negative price
    fireEvent.change(screen.getByLabelText(/date to/i), {
      target: { value: '2027-06-20' },
    });
    fireEvent.change(screen.getByLabelText(/min price/i), {
      target: { value: '-5' },
    });
    await user.click(screen.getByRole('button', { name: /^search$/i }));

    expect(await screen.findByText(/prices cannot be negative/i)).toBeInTheDocument();
    expect(getSpy.mock.calls.length).toBe(initialCalls);

    // Fix negative price, test minPrice > maxPrice
    fireEvent.change(screen.getByLabelText(/min price/i), {
      target: { value: '150' },
    });
    fireEvent.change(screen.getByLabelText(/max price/i), {
      target: { value: '50' },
    });
    await user.click(screen.getByRole('button', { name: /^search$/i }));

    expect(
      await screen.findByText(/minimum price cannot exceed maximum price/i)
    ).toBeInTheDocument();
    expect(getSpy.mock.calls.length).toBe(initialCalls);
  });

  it('resets pagination to page 1 when new date or price filters are applied', async () => {
    const user = userEvent.setup();
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue({
      success: true,
      data: { events: page1Events },
      meta: { page: 1, limit: 9, total: 15, totalPages: 2 },
    });

    renderEventsPage();
    await screen.findByText('Cloud Architecture Summit');

    await user.click(screen.getByRole('button', { name: /next/i }));

    await waitFor(() => {
      expect(getSpy).toHaveBeenLastCalledWith('/api/events', {
        params: expect.objectContaining({ page: 2 }),
      });
    });

    await user.type(screen.getByLabelText(/min price/i), '20');
    await user.click(screen.getByRole('button', { name: /^search$/i }));

    await waitFor(() => {
      expect(getSpy).toHaveBeenLastCalledWith('/api/events/search', {
        params: expect.objectContaining({ page: 1, minPrice: 20 }),
      });
    });
  });
});
