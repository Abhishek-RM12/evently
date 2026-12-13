import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';
import { apiClient, ApiClientError } from '../lib/apiClient';

function renderApp({ initialEntries = ['/'], initialUser = null } = {}) {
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

describe('Phase 1 Frontend Authentication & RBAC', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  describe('/register page', () => {
    it('validates form fields and toggles password visibility', async () => {
      const user = userEvent.setup();
      renderApp({ initialEntries: ['/register'] });

      const passwordInput = screen.getByLabelText(/^password$/i);
      expect(passwordInput).toHaveAttribute('type', 'password');

      await user.click(screen.getByRole('button', { name: /show password$/i }));
      expect(passwordInput).toHaveAttribute('type', 'text');

      await user.click(screen.getByRole('button', { name: /create account/i }));

      expect(await screen.findByText(/full name must be at least 2 characters/i)).toBeInTheDocument();
      expect(screen.getByText(/email is required/i)).toBeInTheDocument();
    });

    it('submits valid registration and redirects to /login with success banner', async () => {
      const user = userEvent.setup();
      const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
        success: true,
        data: {
          user: {
            id: 'u-1',
            name: 'Alex Morgan',
            email: 'alex@example.com',
            role: 'MEMBER',
          },
        },
      });

      renderApp({ initialEntries: ['/register'] });

      await user.type(screen.getByLabelText(/full name/i), 'Alex Morgan');
      await user.type(screen.getByLabelText(/email address/i), 'alex@example.com');
      await user.type(screen.getByLabelText(/^password$/i), 'StrongPass123');
      await user.type(screen.getByLabelText(/^confirm password$/i), 'StrongPass123');
      await user.click(screen.getByRole('button', { name: /create account/i }));

      await waitFor(() => {
        expect(postSpy).toHaveBeenCalledWith('/api/auth/register', {
          name: 'Alex Morgan',
          email: 'alex@example.com',
          password: 'StrongPass123',
        });
      });

      expect(
        await screen.findByRole('heading', { name: /sign in to evently/i })
      ).toBeInTheDocument();
      expect(
        screen.getByText(/account created successfully/i)
      ).toBeInTheDocument();
      expect(screen.getByLabelText(/email address/i)).toHaveValue('alex@example.com');
    });

    it('displays server registration errors cleanly', async () => {
      const user = userEvent.setup();
      vi.spyOn(apiClient, 'post').mockRejectedValueOnce(
        new ApiClientError('An account with this email address already exists.', {
          status: 409,
          code: 'EMAIL_ALREADY_EXISTS',
        })
      );

      renderApp({ initialEntries: ['/register'] });

      await user.type(screen.getByLabelText(/full name/i), 'Alex Morgan');
      await user.type(screen.getByLabelText(/email address/i), 'alex@example.com');
      await user.type(screen.getByLabelText(/^password$/i), 'StrongPass123');
      await user.type(screen.getByLabelText(/^confirm password$/i), 'StrongPass123');
      await user.click(screen.getByRole('button', { name: /create account/i }));

      expect(
        await screen.findByText(/an account with this email address already exists/i)
      ).toBeInTheDocument();
    });
  });

  describe('/login page & session security', () => {
    it('logs in a MEMBER, redirects to /dashboard, and does not write tokens to localStorage', async () => {
      const user = userEvent.setup();
      vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
        success: true,
        data: {
          user: {
            id: 'u-1',
            name: 'Alex Morgan',
            email: 'alex@example.com',
            role: 'MEMBER',
          },
          token: 'jwt-should-not-go-to-localstorage',
          csrfToken: 'csrf-123',
        },
      });

      renderApp({ initialEntries: ['/login'] });

      const passwordInput = screen.getByLabelText(/^password$/i);
      expect(passwordInput).toHaveAttribute('type', 'password');
      await user.click(screen.getByRole('button', { name: /show password/i }));
      expect(passwordInput).toHaveAttribute('type', 'text');

      await user.type(screen.getByLabelText(/email address/i), 'alex@example.com');
      await user.type(passwordInput, 'StrongPass123');
      await user.click(screen.getByRole('button', { name: /^sign in$/i }));

      expect(
        await screen.findByRole('heading', { name: /welcome, alex morgan/i })
      ).toBeInTheDocument();
      expect(window.localStorage.length).toBe(0);
    });

    it('shows clear error banner when login credentials are rejected', async () => {
      const user = userEvent.setup();
      vi.spyOn(apiClient, 'post').mockRejectedValueOnce(
        new ApiClientError('Invalid email or password.', {
          status: 401,
          code: 'INVALID_CREDENTIALS',
        })
      );

      renderApp({ initialEntries: ['/login'] });

      await user.type(screen.getByLabelText(/email address/i), 'alex@example.com');
      await user.type(screen.getByLabelText(/^password$/i), 'WrongPass123');
      await user.click(screen.getByRole('button', { name: /^sign in$/i }));

      expect(
        await screen.findByText('Invalid email or password.')
      ).toBeInTheDocument();
    });
  });

  describe('Protected routes & role-aware navigation', () => {
    it('redirects unauthenticated users from /dashboard to /login', async () => {
      renderApp({ initialEntries: ['/dashboard'], initialUser: null });

      expect(
        await screen.findByRole('heading', { name: /sign in to evently/i })
      ).toBeInTheDocument();
    });

    it('allows MEMBER to access /dashboard, hides Admin Console nav, and blocks /admin', () => {
      renderApp({
        initialEntries: ['/admin'],
        initialUser: {
          id: 'u-member',
          name: 'Member One',
          email: 'member@example.com',
          role: 'MEMBER',
        },
      });

      expect(screen.getByRole('heading', { name: /access denied/i })).toBeInTheDocument();
      expect(screen.queryByRole('link', { name: /admin console/i })).not.toBeInTheDocument();
      expect(screen.getByRole('link', { name: /dashboard/i })).toBeInTheDocument();
    });

    it('allows ADMIN to access /admin and displays Admin Console navigation', async () => {
      vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
        success: true,
        data: { events: [] },
        meta: { page: 1, limit: 10, total: 0, totalPages: 1 },
      });

      renderApp({
        initialEntries: ['/admin'],
        initialUser: {
          id: 'u-admin',
          name: 'Admin User',
          email: 'admin@example.com',
          role: 'ADMIN',
        },
      });

      expect(
        await screen.findByRole('heading', { name: /event management/i })
      ).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /admin console/i })).toBeInTheDocument();
    });
  });

  describe('AuthContext hydration & logout session cleanup', () => {
    it('hydrates authenticated session from GET /api/auth/me on mount without initialUser', async () => {
      const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
        success: true,
        data: {
          user: {
            id: 'u-hydrated',
            name: 'Hydrated Member',
            email: 'hydrated@example.com',
            role: 'MEMBER',
          },
          csrfToken: 'hydrated-csrf-token',
        },
      });

      const testQueryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
      });

      render(
        <QueryClientProvider client={testQueryClient}>
          <AuthProvider>
            <MemoryRouter initialEntries={['/dashboard']}>
              <AppRoutes />
            </MemoryRouter>
          </AuthProvider>
        </QueryClientProvider>
      );

      expect(
        await screen.findByRole('heading', { name: /welcome, hydrated member/i })
      ).toBeInTheDocument();
      expect(getSpy).toHaveBeenCalledWith('/api/auth/me');
    });

    it('falls back to unauthenticated state when GET /api/auth/me fails on mount', async () => {
      vi.spyOn(apiClient, 'get').mockRejectedValueOnce(
        new ApiClientError('Authentication required.', { status: 401 })
      );

      const testQueryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
      });

      render(
        <QueryClientProvider client={testQueryClient}>
          <AuthProvider>
            <MemoryRouter initialEntries={['/dashboard']}>
              <AppRoutes />
            </MemoryRouter>
          </AuthProvider>
        </QueryClientProvider>
      );

      expect(
        await screen.findByRole('heading', { name: /sign in to evently/i })
      ).toBeInTheDocument();
    });

    it('calls POST /api/auth/logout, clears session state, and redirects to /login', async () => {
      const user = userEvent.setup();
      const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
        success: true,
        message: 'Logged out successfully.',
        data: null,
      });

      renderApp({
        initialEntries: ['/dashboard'],
        initialUser: {
          id: 'u-member',
          name: 'Member One',
          email: 'member@example.com',
          role: 'MEMBER',
        },
      });

      expect(
        screen.getByRole('heading', { name: /welcome, member one/i })
      ).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: /sign out/i }));

      await waitFor(() => {
        expect(postSpy).toHaveBeenCalledWith('/api/auth/logout');
      });

      expect(
        await screen.findByRole('heading', { name: /sign in to evently/i })
      ).toBeInTheDocument();
      expect(screen.queryByRole('link', { name: /dashboard/i })).not.toBeInTheDocument();
    });
  });
});
