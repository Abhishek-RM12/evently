import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { setCsrfTokenProvider } from '../lib/apiClient';
import { fetchMeRequest, loginRequest, logoutRequest, registerRequest } from '../lib/authApi';
import { clearUserScopedQueries } from '../lib/queryClient';

const AuthContext = createContext(null);

export function AuthProvider({ children, initialUser = undefined }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState(initialUser ?? null);
  const [csrfToken, setCsrfToken] = useState(null);
  const [isInitializing, setIsInitializing] = useState(initialUser === undefined);
  const [sessionEpoch, setSessionEpoch] = useState(0);

  const sessionEpochRef = useRef(0);
  const activeUserIdRef = useRef(initialUser?.id ?? null);

  const executeSessionQuery = useCallback(async (queryFn) => {
    const capturedEpoch = sessionEpochRef.current;
    const capturedUserId = activeUserIdRef.current;

    if (!capturedUserId) {
      throw new Error('Authentication required for session-scoped query.');
    }

    const result = await queryFn();

    if (
      sessionEpochRef.current !== capturedEpoch ||
      activeUserIdRef.current !== capturedUserId
    ) {
      throw new Error('Authenticated session changed during request.');
    }

    return result;
  }, []);

  useEffect(() => {
    setCsrfTokenProvider(() => csrfToken);
  }, [csrfToken]);

  useEffect(() => {
    if (initialUser !== undefined) {
      return undefined;
    }

    let isMounted = true;

    async function hydrateSession() {
      try {
        const response = await fetchMeRequest();
        if (isMounted) {
          const hydratedUser = response?.data?.user ?? null;
          sessionEpochRef.current += 1;
          activeUserIdRef.current = hydratedUser?.id ?? null;
          setSessionEpoch(sessionEpochRef.current);
          setUser(hydratedUser);
          if (response?.data?.csrfToken) {
            setCsrfToken(response.data.csrfToken);
          }
        }
      } catch {
        if (isMounted) {
          sessionEpochRef.current += 1;
          activeUserIdRef.current = null;
          setSessionEpoch(sessionEpochRef.current);
          setUser(null);
          setCsrfToken(null);
          await clearUserScopedQueries(queryClient);
        }
      } finally {
        if (isMounted) {
          setIsInitializing(false);
        }
      }
    }

    hydrateSession();

    return () => {
      isMounted = false;
    };
  }, [initialUser, queryClient]);

  const register = useCallback(async (payload) => {
    return registerRequest(payload);
  }, []);

  const login = useCallback(
    async (payload) => {
      const response = await loginRequest(payload);
      const authenticatedUser = response?.data?.user ?? null;
      const nextCsrfToken = response?.data?.csrfToken ?? null;

      sessionEpochRef.current += 1;
      activeUserIdRef.current = authenticatedUser?.id ?? null;

      await clearUserScopedQueries(queryClient);

      setSessionEpoch(sessionEpochRef.current);
      setUser(authenticatedUser);
      setCsrfToken(nextCsrfToken);
      return authenticatedUser;
    },
    [queryClient]
  );

  const logout = useCallback(async () => {
    sessionEpochRef.current += 1;
    activeUserIdRef.current = null;
    setSessionEpoch(sessionEpochRef.current);

    await clearUserScopedQueries(queryClient);

    try {
      await logoutRequest();
    } finally {
      await clearUserScopedQueries(queryClient);
      setUser(null);
      setCsrfToken(null);
    }
  }, [queryClient]);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isAdmin: user?.role === 'ADMIN',
      isInitializing,
      sessionEpoch,
      executeSessionQuery,
      register,
      login,
      logout,
    }),
    [user, isInitializing, sessionEpoch, executeSessionQuery, register, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
