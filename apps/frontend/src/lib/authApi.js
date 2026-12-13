import { apiClient } from './apiClient';

export function registerRequest(payload) {
  return apiClient.post('/api/auth/register', payload);
}

export function loginRequest(payload) {
  return apiClient.post('/api/auth/login', payload, {
    headers: {
      'X-Auth-Transport': 'cookie',
    },
  });
}

export function fetchMeRequest() {
  return apiClient.get('/api/auth/me');
}

export function logoutRequest() {
  return apiClient.post('/api/auth/logout');
}
