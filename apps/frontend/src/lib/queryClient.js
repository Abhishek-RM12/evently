import { QueryClient } from '@tanstack/react-query';

export const USER_SCOPED_QUERY_PREFIXES = [['my-bookings'], ['admin-events']];

export async function clearUserScopedQueries(client) {
  if (!client) return;

  await Promise.all(
    USER_SCOPED_QUERY_PREFIXES.map((queryKey) => client.cancelQueries({ queryKey }))
  );
  USER_SCOPED_QUERY_PREFIXES.forEach((queryKey) => {
    client.removeQueries({ queryKey });
  });
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 30 * 1000,
    },
    mutations: {
      retry: 0,
    },
  },
});
