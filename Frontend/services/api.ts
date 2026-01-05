import { API_BASE_URL } from '../constants';

const getHeaders = (token?: string | null) => {
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
};

// Generic fetch wrapper
export const apiRequest = async <T,>(
  endpoint: string,
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' = 'GET',
  body?: unknown,
  token?: string | null
): Promise<T> => {
  const config: RequestInit = {
    method,
    headers: getHeaders(token),
  };

  if (body) {
    if (method === 'POST' && endpoint.includes('/token')) {
      // Handle Form URL Encoded for Token endpoint specific to FastAPI OAuth2 implementation
      const formData = new URLSearchParams();
      Object.entries(body as Record<string, string>).forEach(([key, value]) => {
        formData.append(key, value);
      });
      config.body = formData;
      config.headers = { 'Content-Type': 'application/x-www-form-urlencoded' };
    } else {
      config.body = JSON.stringify(body);
    }
  }

  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, config);

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.detail || `Error ${response.status}: ${response.statusText}`);
    }

    // Handle 204 No Content (DELETE responses)
    if (response.status === 204) {
      return {} as T;
    }

    return await response.json();
  } catch (error) {
    console.error(`API Request failed: ${endpoint}`, error);
    throw error;
  }
};
