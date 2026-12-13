import { apiClient } from './apiClient';

export function bookEventRequest(eventId, tickets) {
  return apiClient.post(`/api/events/${eventId}/book`, { tickets });
}

export function fetchMyBookingsRequest(params = {}) {
  const clean = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      clean[key] = value;
    }
  }
  return apiClient.get('/api/bookings/me', { params: clean });
}

export function cancelBookingRequest(bookingId) {
  return apiClient.post(`/api/bookings/${bookingId}/cancel`);
}
