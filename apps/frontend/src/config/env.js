const apiBaseUrl =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, '') || 'http://localhost:5000';

export const env = Object.freeze({
  apiBaseUrl,
});
