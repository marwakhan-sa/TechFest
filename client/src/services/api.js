import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true, // send the HTTP-only auth cookie
});

// Turn any failure into { message, fields, status } for the UI.
export function parseError(err) {
  const data = err?.response?.data;
  return {
    status: err?.response?.status,
    message: data?.message || (err?.response ? 'Something went wrong.' : 'Cannot reach the server. Check your connection and try again.'),
    fields: data?.fields || {},
  };
}

export default api;
