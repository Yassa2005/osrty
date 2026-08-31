import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('osrty_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Normalizes error messages so pages can just read err.message (Arabic-first).
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const data = err.response?.data;
    const message = data?.errorAr || data?.error || 'حدث خطأ ما، برجاء المحاولة مرة أخرى.';
    return Promise.reject(new Error(message));
  }
);

export default api;
