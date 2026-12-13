import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorState } from '../components/common/ErrorState';
import { LoadingState } from '../components/common/LoadingState';
import { apiClient } from '../lib/apiClient';

function renderWithProviders(initialEntries = ['/']) {
  const testQueryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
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

describe('Frontend Foundation', () => {
  it('renders the main light-theme layout and overview page', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
      success: true,
      data: { status: 'ok', database: 'connected' },
    });

    renderWithProviders(['/']);

    expect(screen.getByText('Evently')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /event ticket booking platform/i })
    ).toBeInTheDocument();
    expect(await screen.findByText('Connected')).toBeInTheDocument();
  });

  it('renders the 404 page for unknown routes', () => {
    renderWithProviders(['/non-existent-route']);

    expect(
      screen.getByRole('heading', { name: /page not found/i })
    ).toBeInTheDocument();
  });

  it('renders LoadingState, EmptyState, and ErrorState components cleanly', () => {
    render(
      <div>
        <LoadingState label="Fetching events..." />
        <EmptyState
          title="No upcoming events"
          description="Check back soon for new schedules."
        />
        <ErrorState
          title="Request failed"
          message="Could not load events."
        />
      </div>
    );

    expect(screen.getByRole('status')).toHaveTextContent('Fetching events...');
    expect(screen.getByText('No upcoming events')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load events.');
  });
});
