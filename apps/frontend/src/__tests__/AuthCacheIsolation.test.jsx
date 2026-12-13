import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';
import { apiClient, ApiClientError } from '../lib/apiClient';

const memberA = {
  id: 'member-a-id',
  name: 'Member Alpha',
  email: 'alpha@example.com',
  role: 'MEMBER',
};

const memberB = {
  id: 'member-b-id',
  name: 'Member Beta',
  email: 'beta@example.com',
  role: 'MEMBER',
};

const memberABooking = {
  id: 'bkg-alpha-1',
  userId: memberA.id,
  eventId: 'evt-alpha-1',
  quantity: 2,
  unitPriceSnapshot: 55,
  totalAmount: 110,
  status: 'CONFIRMED',
  bookedAt: new Date(Date.now() - 3600 * 1000).toISOString(),
  cancelledAt: null,
  event: {
    id: 'evt-alpha-1',
    eventCode: 'ALPHA-27',
    name: 'Alpha Exclusive Summit',
    venue: 'Bengaluru Arena',
    category: 'Conference',
    eventDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    ticketPrice: 55,
    totalSeats: 100,
    availableSeats: 98,
  },
};

function createSessionQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        staleTime: 30 * 1000,
      },
      mutations: {
        retry: false,
      },
    },
  });
}

function renderSessionApp({ queryClient, initialEntries = ['/login'], initialUser = undefined } = {}) {
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider initialUser={initialUser}>
        <MemoryRouter initialEntries={initialEntries}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}

async function signInViaUi(user, email, password = 'StrongPassword123') {
  await user.type(await screen.findByLabelText(/email address/i), email);
  await user.type(screen.getByLabelText(/^password$/i), password);
  await user.click(screen.getByRole('button', { name: /^sign in$/i }));
}

function createDeferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('Phase 4 Stage 2A — Cross-User TanStack Query Cache Isolation (AUD-M1)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('scopes bookings cache by authenticated user ID and clears user cache on logout so Member B never sees Member A data', async () => {
    const user = userEvent.setup();
    const queryClient = createSessionQueryClient();

    vi.spyOn(apiClient, 'get').mockImplementation((url) => {
      if (url === '/api/auth/me') {
        return Promise.reject(new ApiClientError('Unauthenticated', { status: 401 }));
      }
      if (url === '/api/bookings/me') {
        if (currentServerUser === 'alpha') {
          return Promise.resolve({
            success: true,
            data: { bookings: [memberABooking] },
            meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
          });
        }
        return Promise.resolve({
          success: true,
          data: { bookings: [] },
          meta: { page: 1, limit: 10, total: 0, totalPages: 1 },
        });
      }
      return Promise.resolve({ success: true, data: {} });
    });

    let currentServerUser = 'alpha';
    vi.spyOn(apiClient, 'post').mockImplementation((url, body) => {
      if (url === '/api/auth/login') {
        if (body?.email === memberA.email) {
          currentServerUser = 'alpha';
          return Promise.resolve({
            success: true,
            data: { user: memberA, csrfToken: 'csrf-a' },
          });
        }
        currentServerUser = 'beta';
        return Promise.resolve({
          success: true,
          data: { user: memberB, csrfToken: 'csrf-b' },
        });
      }
      if (url === '/api/auth/logout') {
        currentServerUser = null;
        return Promise.resolve({ success: true, data: null });
      }
      return Promise.resolve({ success: true, data: {} });
    });

    renderSessionApp({ queryClient });

    // 1. Member A logs in and views My Bookings
    await signInViaUi(user, memberA.email);
    const desktopNav = await screen.findByRole('navigation', { name: /primary navigation/i });
    await user.click(within(desktopNav).getByRole('link', { name: /my bookings/i }));

    expect(await screen.findByText('Alpha Exclusive Summit')).toBeInTheDocument();

    // Bookings cache must include Member A's user ID
    const memberACacheEntries = queryClient.getQueriesData({
      queryKey: ['my-bookings', memberA.id],
    });
    expect(memberACacheEntries.length).toBeGreaterThan(0);

    // 2. Member A logs out -> cached user data must be cleared immediately
    await user.click(screen.getAllByRole('button', { name: /sign out/i })[0]);
    expect(await screen.findByRole('heading', { name: /sign in to evently/i })).toBeInTheDocument();
    expect(queryClient.getQueriesData({ queryKey: ['my-bookings'] })).toEqual([]);

    // 3. Member B logs in within the same tab (staleTime still active) -> must NOT see Member A's bookings
    await signInViaUi(user, memberB.email);
    const navB = await screen.findByRole('navigation', { name: /primary navigation/i });
    await user.click(within(navB).getByRole('link', { name: /my bookings/i }));

    expect(await screen.findByText(/no bookings yet/i)).toBeInTheDocument();
    expect(screen.queryByText('Alpha Exclusive Summit')).not.toBeInTheDocument();
  });

  it('fetches correct bookings when switching from Member B back to Member A without a page reload', async () => {
    const user = userEvent.setup();
    const queryClient = createSessionQueryClient();
    let currentServerUser = 'beta';

    vi.spyOn(apiClient, 'get').mockImplementation((url) => {
      if (url === '/api/auth/me') {
        return Promise.reject(new ApiClientError('Unauthenticated', { status: 401 }));
      }
      if (url === '/api/bookings/me') {
        if (currentServerUser === 'alpha') {
          return Promise.resolve({
            success: true,
            data: { bookings: [memberABooking] },
            meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
          });
        }
        return Promise.resolve({
          success: true,
          data: { bookings: [] },
          meta: { page: 1, limit: 10, total: 0, totalPages: 1 },
        });
      }
      return Promise.resolve({ success: true, data: {} });
    });

    vi.spyOn(apiClient, 'post').mockImplementation((url, body) => {
      if (url === '/api/auth/login') {
        if (body?.email === memberA.email) {
          currentServerUser = 'alpha';
          return Promise.resolve({
            success: true,
            data: { user: memberA, csrfToken: 'csrf-a' },
          });
        }
        currentServerUser = 'beta';
        return Promise.resolve({
          success: true,
          data: { user: memberB, csrfToken: 'csrf-b' },
        });
      }
      return Promise.resolve({ success: true, data: null });
    });

    renderSessionApp({ queryClient });

    // Member B logs in and caches empty bookings
    await signInViaUi(user, memberB.email);
    const navB = await screen.findByRole('navigation', { name: /primary navigation/i });
    await user.click(within(navB).getByRole('link', { name: /my bookings/i }));
    expect(await screen.findByText(/no bookings yet/i)).toBeInTheDocument();

    // Switch back to Member A without reloading the browser
    await user.click(screen.getAllByRole('button', { name: /sign out/i })[0]);
    await signInViaUi(user, memberA.email);
    const navA = await screen.findByRole('navigation', { name: /primary navigation/i });
    await user.click(within(navA).getByRole('link', { name: /my bookings/i }));

    expect(await screen.findByText('Alpha Exclusive Summit')).toBeInTheDocument();
  });

  it('prevents a previous user in-flight bookings query from repopulating cache or UI after switching accounts', async () => {
    const user = userEvent.setup();
    const queryClient = createSessionQueryClient();
    const memberADeferred = createDeferred();
    let bookingCallCount = 0;

    vi.spyOn(apiClient, 'get').mockImplementation((url) => {
      if (url === '/api/auth/me') {
        return Promise.reject(new ApiClientError('Unauthenticated', { status: 401 }));
      }
      if (url === '/api/bookings/me') {
        bookingCallCount += 1;
        if (bookingCallCount === 1) {
          return memberADeferred.promise;
        }
        return Promise.resolve({
          success: true,
          data: { bookings: [] },
          meta: { page: 1, limit: 10, total: 0, totalPages: 1 },
        });
      }
      return Promise.resolve({ success: true, data: {} });
    });

    vi.spyOn(apiClient, 'post').mockImplementation((url, body) => {
      if (url === '/api/auth/login') {
        const loggedUser = body?.email === memberA.email ? memberA : memberB;
        return Promise.resolve({
          success: true,
          data: { user: loggedUser, csrfToken: 'csrf-token' },
        });
      }
      return Promise.resolve({ success: true, data: null });
    });

    renderSessionApp({ queryClient });

    // Start Member A's bookings fetch (remains in-flight)
    await signInViaUi(user, memberA.email);
    const navA = await screen.findByRole('navigation', { name: /primary navigation/i });
    await user.click(within(navA).getByRole('link', { name: /my bookings/i }));
    await waitFor(() => expect(bookingCallCount).toBe(1));

    // Member A logs out while request is still in-flight, and Member B logs in
    await user.click(screen.getAllByRole('button', { name: /sign out/i })[0]);
    await signInViaUi(user, memberB.email);
    const navB = await screen.findByRole('navigation', { name: /primary navigation/i });
    await user.click(within(navB).getByRole('link', { name: /my bookings/i }));

    expect(await screen.findByText(/no bookings yet/i)).toBeInTheDocument();

    // Now resolve Member A's delayed in-flight response
    memberADeferred.resolve({
      success: true,
      data: { bookings: [memberABooking] },
      meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });

    await waitFor(() => {
      expect(screen.queryByText('Alpha Exclusive Summit')).not.toBeInTheDocument();
    });

    // Neither active Member B's cache nor any residual Member A cache may hold Member A's stale data
    const allBookingsCaches = queryClient.getQueriesData({ queryKey: ['my-bookings'] });
    const hasAlphaBookingInAnyCache = allBookingsCaches.some(([, data]) =>
      data?.data?.bookings?.some((b) => b.id === memberABooking.id)
    );
    expect(hasAlphaBookingInAnyCache).toBe(false);
  });

  it('prevents unauthenticated visitors from executing or viewing cached authenticated queries', async () => {
    const user = userEvent.setup();
    const queryClient = createSessionQueryClient();

    const getSpy = vi.spyOn(apiClient, 'get').mockImplementation((url) => {
      if (url === '/api/auth/me') {
        return Promise.reject(new ApiClientError('Unauthenticated', { status: 401 }));
      }
      if (url === '/api/bookings/me') {
        return Promise.resolve({
          success: true,
          data: { bookings: [memberABooking] },
          meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
        });
      }
      return Promise.resolve({ success: true, data: {} });
    });

    vi.spyOn(apiClient, 'post').mockResolvedValue({
      success: true,
      data: { user: memberA, csrfToken: 'csrf-a' },
    });

    renderSessionApp({ queryClient });

    await signInViaUi(user, memberA.email);
    const navA = await screen.findByRole('navigation', { name: /primary navigation/i });
    await user.click(within(navA).getByRole('link', { name: /my bookings/i }));
    expect(await screen.findByText('Alpha Exclusive Summit')).toBeInTheDocument();

    const callsBeforeLogout = getSpy.mock.calls.filter(([u]) => u === '/api/bookings/me').length;

    await user.click(screen.getAllByRole('button', { name: /sign out/i })[0]);
    expect(await screen.findByRole('heading', { name: /sign in to evently/i })).toBeInTheDocument();

    expect(queryClient.getQueriesData({ queryKey: ['my-bookings'] })).toEqual([]);
    expect(screen.queryByText('Alpha Exclusive Summit')).not.toBeInTheDocument();
    expect(getSpy.mock.calls.filter(([u]) => u === '/api/bookings/me').length).toBe(
      callsBeforeLogout
    );
  });

  it('preserves unrelated public events cache when clearing user-scoped caches on logout', async () => {
    const user = userEvent.setup();
    const queryClient = createSessionQueryClient();

    vi.spyOn(apiClient, 'get').mockImplementation((url) => {
      if (url === '/api/auth/me') {
        return Promise.reject(new ApiClientError('Unauthenticated', { status: 401 }));
      }
      if (url === '/api/events') {
        return Promise.resolve({
          success: true,
          data: { events: [memberABooking.event] },
          meta: { page: 1, limit: 9, total: 1, totalPages: 1 },
        });
      }
      if (url === '/api/bookings/me') {
        return Promise.resolve({
          success: true,
          data: { bookings: [memberABooking] },
          meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
        });
      }
      return Promise.resolve({ success: true, data: {} });
    });

    vi.spyOn(apiClient, 'post').mockResolvedValue({
      success: true,
      data: { user: memberA, csrfToken: 'csrf-a' },
    });

    renderSessionApp({ queryClient });

    await signInViaUi(user, memberA.email);
    const navA = await screen.findByRole('navigation', { name: /primary navigation/i });
    await user.click(within(navA).getByRole('link', { name: /events/i }));
    expect(await screen.findByText('Alpha Exclusive Summit')).toBeInTheDocument();

    await user.click(within(navA).getByRole('link', { name: /my bookings/i }));
    expect(await screen.findByText(/ref: bkg-alpha-1/i)).toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: /sign out/i })[0]);
    expect(await screen.findByRole('heading', { name: /sign in to evently/i })).toBeInTheDocument();

    expect(queryClient.getQueriesData({ queryKey: ['my-bookings'] })).toEqual([]);
    expect(queryClient.getQueriesData({ queryKey: ['events'] }).length).toBeGreaterThan(0);
  });
});
