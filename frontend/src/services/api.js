import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

let inMemoryAccessToken = null;

export function setAccessToken(token) {
  inMemoryAccessToken = token || null;
}

export function getAccessToken() {
  return inMemoryAccessToken;
}

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  if (inMemoryAccessToken) {
    config.headers.Authorization = `Bearer ${inMemoryAccessToken}`;
  }
  return config;
});

let refreshPromise = null;

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const isAuthEndpoint =
      originalRequest?.url?.includes('/auth/login') ||
      originalRequest?.url?.includes('/auth/register') ||
      originalRequest?.url?.includes('/auth/refresh');

    if (error.response?.status === 401 && !originalRequest?._retry && !isAuthEndpoint) {
      originalRequest._retry = true;
      try {
        if (!refreshPromise) {
          refreshPromise = axios
            .post(`${API_BASE_URL}/auth/refresh`, {}, { withCredentials: true })
            .then((res) => {
              const newToken = res.data?.data?.accessToken || null;
              setAccessToken(newToken);
              return newToken;
            })
            .finally(() => {
              refreshPromise = null;
            });
        }
        const newToken = await refreshPromise;
        if (newToken) {
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
          return api(originalRequest);
        }
      } catch (refreshError) {
        setAccessToken(null);
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export const authApi = {
  register: (payload) => api.post('/auth/register', payload).then((r) => r.data),
  login: (payload) => api.post('/auth/login', payload).then((r) => r.data),
  refresh: () => api.post('/auth/refresh', {}).then((r) => r.data),
  logout: () => api.post('/auth/logout', {}).then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data),
};

export const usersApi = {
  list: (params) => api.get('/users', { params }).then((r) => r.data),
  create: (payload) => api.post('/users', payload).then((r) => r.data),
  update: (id, payload) => api.patch(`/users/${id}`, payload).then((r) => r.data),
  updateProfile: (payload) => api.put('/users/profile/me', payload).then((r) => r.data),
  listDoctorPatients: () => api.get('/users/doctor/patients').then((r) => r.data),
};

export const doctorsApi = {
  list: (params) => api.get('/doctors', { params }).then((r) => r.data),
  detail: (id) => api.get(`/doctors/${id}`).then((r) => r.data),
};

export const schedulesApi = {
  list: (params) => api.get('/schedules', { params }).then((r) => r.data),
  create: (payload) => api.post('/schedules', payload).then((r) => r.data),
  update: (id, payload) => api.patch(`/schedules/${id}`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/schedules/${id}`).then((r) => r.data),
};

export const consultationsApi = {
  list: (params) => api.get('/consultations', { params }).then((r) => r.data),
  book: (payload) => api.post('/consultations', payload).then((r) => r.data),
  createDirect: (payload) => api.post('/consultations/direct', payload).then((r) => r.data),
  detail: (id) => api.get(`/consultations/${id}`).then((r) => r.data),
  updateStatus: (id, status) => api.patch(`/consultations/${id}/status`, { status }).then((r) => r.data),
};

export const conversationsApi = {
  list: () => api.get('/conversations').then((r) => r.data),
  detail: (id) => api.get(`/conversations/${id}`).then((r) => r.data),
  messages: (id, params) => api.get(`/conversations/${id}/messages`, { params }).then((r) => r.data),
  sync: (id, afterSequence, deviceId, limit = 50) =>
    api
      .get(`/conversations/${id}/messages/sync`, {
        params: { after_sequence: afterSequence, limit },
        headers: { 'x-device-id': deviceId },
      })
      .then((r) => r.data),
};

export const medicalRecordsApi = {
  list: (params) => api.get('/medical-records', { params }).then((r) => r.data),
  getByConsultation: (consultationId) =>
    api.get(`/medical-records/consultation/${consultationId}`).then((r) => r.data),
  upsertByConsultation: (consultationId, payload) =>
    api.put(`/medical-records/consultation/${consultationId}`, payload).then((r) => r.data),
};

export const experimentsApi = {
  list: (params) => api.get('/experiments', { params }).then((r) => r.data),
  create: (payload) => api.post('/experiments', payload).then((r) => r.data),
  detail: (id) => api.get(`/experiments/${id}`).then((r) => r.data),
  start: (id) => api.post(`/experiments/${id}/start`).then((r) => r.data),
  markDisruption: (id, payload) => api.post(`/experiments/${id}/disruption`, payload).then((r) => r.data),
  complete: (id, status = 'completed') => api.post(`/experiments/${id}/complete`, { status }).then((r) => r.data),
  metrics: (params) => api.get('/experiments/metrics', { params }).then((r) => r.data),
  logs: (params) => api.get('/experiments/logs', { params }).then((r) => r.data),
  createLog: (payload) => api.post('/experiments/logs', payload).then((r) => r.data),
  exportJson: (id) => api.get(`/experiments/${id}/export`, { responseType: 'blob' }),
};

export const systemApi = {
  health: () => api.get('/health').then((r) => r.data),
  getSettings: () => api.get('/system/settings').then((r) => r.data),
  updateSettings: (payload) => api.put('/system/settings', payload).then((r) => r.data),
};

export default api;
