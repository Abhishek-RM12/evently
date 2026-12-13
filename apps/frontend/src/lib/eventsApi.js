import { apiClient } from './apiClient';

function buildQueryParams(params = {}) {
  const clean = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      clean[key] = value;
    }
  }
  return clean;
}

export function fetchEventsRequest(params = {}) {
  return apiClient.get('/api/events', {
    params: buildQueryParams(params),
  });
}

export function searchEventsRequest(params = {}) {
  return apiClient.get('/api/events/search', {
    params: buildQueryParams(params),
  });
}

export function fetchEventByIdRequest(id) {
  return apiClient.get(`/api/events/${id}`);
}

export function createEventRequest(payload) {
  return apiClient.post('/api/events', payload);
}

export function updateEventRequest(id, payload) {
  return apiClient.put(`/api/events/${id}`, payload);
}

export function deleteEventRequest(id) {
  return apiClient.delete(`/api/events/${id}`);
}

export function addEventSeatsRequest(id, seats) {
  return apiClient.post(`/api/events/${id}/add-seats`, { seats });
}
