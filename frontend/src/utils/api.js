/**
 * Axios API Client Configuration
 * Handles JWT token injection, refresh, and auto-logout
 */
import axios from 'axios';
import toast from 'react-hot-toast';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor - inject JWT token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('accessToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor - handle token refresh and errors
let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            return api(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      const refreshToken = localStorage.getItem('refreshToken');

      if (!refreshToken) {
        isRefreshing = false;
        handleLogout();
        return Promise.reject(error);
      }

      try {
        const response = await axios.post(`${API_BASE_URL}/auth/refresh`, { refreshToken });
        const { accessToken } = response.data.data;
        
        localStorage.setItem('accessToken', accessToken);
        api.defaults.headers.common.Authorization = `Bearer ${accessToken}`;
        originalRequest.headers.Authorization = `Bearer ${accessToken}`;
        
        processQueue(null, accessToken);
        isRefreshing = false;
        
        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        isRefreshing = false;
        handleLogout();
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

const handleLogout = () => {
  localStorage.removeItem('accessToken');
  localStorage.removeItem('refreshToken');
  localStorage.removeItem('user');
  window.location.href = '/login';
  toast.error('Session expired. Please login again.');
};

// ============================================================
// API SERVICE METHODS
// ============================================================

// Auth
export const authAPI = {
  login: (data) => api.post('/auth/login', data),
  register: (data) => api.post('/auth/register', data),
  logout: (refreshToken) => api.post('/auth/logout', { refreshToken }),
  refreshToken: (refreshToken) => api.post('/auth/refresh', { refreshToken }),
  getProfile: () => api.get('/auth/me'),
  changePassword: (data) => api.put('/auth/change-password', data),
  verifyOtp: (data) => api.post('/auth/verify-otp', data),
};

// Users
export const userAPI = {
  getAll: (params) => api.get('/users', { params }),
  getById: (id) => api.get(`/users/${id}`),
  create: (data) => api.post('/users', data),
  update: (id, data) => api.put(`/users/${id}`, data),
  delete: (id) => api.delete(`/users/${id}`),
  toggleStatus: (id) => api.put(`/users/${id}/toggle-status`),
  resetPassword: (id, data) => api.put(`/users/${id}/reset-password`, data),
  getAuditLogs: (params) => api.get('/users/audit-logs', { params }),
};

// Students
export const studentAPI = {
  getAll: (params) => api.get('/students', { params }),
  getById: (id) => api.get(`/students/${id}`),
  getMyProfile: () => api.get('/students/my-profile'),
  create: (data) => api.post('/students', data),
  update: (id, data) => api.put(`/students/${id}`, data),
  delete: (id) => api.delete(`/students/${id}`),
  bulkUpload: (formData) => api.post('/students/bulk-upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
  getDepartments: () => api.get('/students/departments'),
};

// Exams
export const examAPI = {
  getAll: (params) => api.get('/exams', { params }),
  getById: (id) => api.get(`/exams/${id}`),
  create: (data) => api.post('/exams', data),
  update: (id, data) => api.put(`/exams/${id}`, data),
  delete: (id) => api.delete(`/exams/${id}`),
  addSchedule: (examId, data) => api.post(`/exams/${examId}/schedules`, data),
  getSubjects: (params) => api.get('/exams/subjects', { params }),
  createSubject: (data) => api.post('/exams/subjects', data),
};

// Marks & Results
export const marksAPI = {
  getMarksEntry: (scheduleId) => api.get(`/marks/schedule/${scheduleId}`),
  submitMarks: (scheduleId, data) => api.post(`/marks/schedule/${scheduleId}`, data),
  finalizeMarks: (scheduleId) => api.post(`/marks/schedule/${scheduleId}/finalize`),
  calculateResults: (examId) => api.post(`/marks/results/calculate/${examId}`),
  publishResults: (examId) => api.post(`/marks/results/publish/${examId}`),
  getExamResults: (examId, params) => api.get(`/marks/results/exam/${examId}`, { params }),
  getMyResults: () => api.get('/marks/results/my-results'),
  verifyResult: (uuid) => api.get(`/marks/results/verify/${uuid}`),
};

// Analytics
export const analyticsAPI = {
  getDashboard: () => api.get('/analytics/dashboard'),
  getExamAnalytics: (examId) => api.get(`/analytics/exam/${examId}`),
  getDepartmentAnalytics: (deptId) => api.get(`/analytics/department/${deptId}`),
  getStudentAnalytics: (studentId) => api.get(`/analytics/student/${studentId}`),
};

export default api;
