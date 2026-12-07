import axios from 'axios';
import { normalizeHttpError } from './errors.js';

const TOKEN_KEY = 'eduLearn_token';
const API_BASE_URL = (import.meta.env?.VITE_API_BASE_URL || '/api').replace(/\/$/, '');

function endpointPath(config) {
  if (!config?.url) return '';
  return new URL(config.url, 'http://api.local').pathname.replace(/^\/api(?=\/|$)/, '');
}

function isPublicEndpoint(config) {
  const path = endpointPath(config);
  const method = config.method?.toUpperCase();
  return path === '/auth/login' ||
    (method === 'GET' && (/^\/courses\/?$/.test(path) ||
      /^\/courses\/[^/]+\/?$/.test(path) ||
      /^\/courses\/[^/]+\/modules\/?$/.test(path)));
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: { Accept: 'application/json' },
  withCredentials: false,
});

apiClient.interceptors.request.use((config) => {
  if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
    config.headers.setContentType(false);
  }
  if (config.url !== '/auth/login') {
    const storedToken = typeof window !== 'undefined'
      ? window.sessionStorage.getItem(TOKEN_KEY)
      : null;
    const token = config.authToken || storedToken;
    if (token) config.headers.set('Authorization', `Bearer ${token}`);
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (axios.isCancel(error)) return Promise.reject(error);
    const config = error.config;
    const token = config?.authToken ||
      (typeof window !== 'undefined' ? window.sessionStorage.getItem(TOKEN_KEY) : null);
    if (error.response?.status === 401 && token && !isPublicEndpoint(config)) {
      config?.onUnauthorized?.();
    }
    const normalized = normalizeHttpError(error);
    if (error.response?.status === 401 && isPublicEndpoint(config)) {
      normalized.message = endpointPath(config) === '/auth/login'
        ? 'Identifiants incorrects. Vérifiez vos identifiants.'
        : 'Authentification requise pour cette ressource.';
    }
    if (config?.errorMessage && error.response) normalized.message = config.errorMessage;
    return Promise.reject(normalized);
  },
);
