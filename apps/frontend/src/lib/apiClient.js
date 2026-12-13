import axios from 'axios';
import { env } from '../config/env';

let csrfTokenProvider = () => null;

export function setCsrfTokenProvider(providerFn) {
  csrfTokenProvider = typeof providerFn === 'function' ? providerFn : () => null;
}

function readCookie(name) {
  if (typeof document === 'undefined' || !document.cookie) {
    return null;
  }
  const match = document.cookie
    .split('; ')
    .find((entry) => entry.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.split('=').slice(1).join('=')) : null;
}

export class ApiClientError extends Error {
  constructor(message, { status = 500, code = 'API_ERROR', details = null } = {}) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const apiClient = axios.create({
  baseURL: env.apiBaseUrl,
  timeout: 15000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const method = (config.method || 'get').toUpperCase();
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    const csrfToken = csrfTokenProvider() || readCookie('csrf_token');
    if (csrfToken) {
      config.headers['X-CSRF-Token'] = csrfToken;
    }
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const status = error.response?.status || 0;
    const errorPayload = error.response?.data?.error;

    const message =
      errorPayload?.message ||
      (status === 0
        ? 'Unable to reach the server. Please check your connection.'
        : 'An unexpected request error occurred.');

    const code = errorPayload?.code || (status === 0 ? 'NETWORK_ERROR' : 'HTTP_ERROR');
    const details = errorPayload?.details || null;

    return Promise.reject(new ApiClientError(message, { status, code, details }));
  }
);
