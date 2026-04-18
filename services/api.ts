const PROD_API_BASE_URL = 'https://oa-reader-backend.unself.cn/api';

export function getApiBaseUrl() {
  return process.env.EXPO_PUBLIC_API_BASE_URL || PROD_API_BASE_URL;
}

export function buildAuthHeaders(token?: string | null) {
  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}
