/**
 * Lightweight API utility for interacting with the Nix backend (FastAPI)
 *
 * NOTE: meetingApi methods below are temporary stubs and are
 * NOT yet wired to the Nix backend. They will be replaced with Nook API
 * calls in a future task.
 */

const rawApiUrl = import.meta.env.VITE_API_URL || 'http://localhost:8000';
const API_BASE_URL = rawApiUrl.endsWith('/api') ? rawApiUrl : `${rawApiUrl}/api`;

/**
 * Generic fetch wrapper that automatically attaches the stored JWT token
 */
export async function apiRequest(endpoint, options = {}) {
  const token = localStorage.getItem('nix_auth_token');

  const defaultHeaders = {
    'Content-Type': 'application/json',
  };

  if (token) {
    defaultHeaders['Authorization'] = `Bearer ${token}`;
  }

  const config = {
    ...options,
    headers: {
      ...defaultHeaders,
      ...options.headers,
    },
  };

  // Browser fetch will automatically set the correct Content-Type with boundary for FormData
  if (options.body instanceof FormData) {
    delete config.headers['Content-Type'];
  }

  if (config.body && typeof config.body === 'object' && !(config.body instanceof FormData)) {
    config.body = JSON.stringify(config.body);
  }

  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, config);
    
    // Check if the response has content before parsing JSON
    const contentType = response.headers.get("content-type");
    let data = {};
    if (contentType && contentType.indexOf("application/json") !== -1) {
      data = await response.json().catch(() => ({}));
    }

    if (!response.ok) {
      if (response.status === 401) {
        const error = new Error(data.message || data.detail || 'Authentication failed. Please log in again.');
        error.status = 401;
        error.data = data;
        throw error;
      }
      const errorMessage = data.message || data.detail || `Request failed with status ${response.status}`;
      const error = new Error(errorMessage);
      error.status = response.status;
      error.data = data;
      throw error;
    }

    return data;
  } catch (error) {
    if (error.name === 'TypeError' && error.message.includes('Failed to fetch')) {
      const networkError = new Error('Cannot connect to Nix backend server. This may be due to the server being offline, a network issue, or a CORS policy restriction.');
      networkError.status = 503;
      throw networkError;
    }
    throw error;
  }
}

// Authentication API methods
export const authApi = {
  register: (name, email, password) =>
    apiRequest('/auth/register', {
      method: 'POST',
      body: { name, email, password },
    }),

  login: (email, password) =>
    apiRequest('/auth/login', {
      method: 'POST',
      body: { email, password },
    }),

  getMe: () =>
    apiRequest('/auth/me', {
      method: 'GET',
    }),

  checkHealth: () =>
    apiRequest('/health', {
      method: 'GET',
    }),
};

// Nook API methods
export const nookApi = {
  createNook: (data = {}) =>
    apiRequest('/nooks', {
      method: 'POST',
      body: data,
    }),

  getNooks: () =>
    apiRequest('/nooks', {
      method: 'GET',
    }),

  getNook: (id) =>
    apiRequest(`/nooks/${encodeURIComponent(id)}`, {
      method: 'GET',
    }),

  joinNook: (id) =>
    apiRequest(`/nooks/${encodeURIComponent(id)}/join`, {
      method: 'POST',
    }),

  leaveNook: (id) =>
    apiRequest(`/nooks/${encodeURIComponent(id)}/leave`, {
      method: 'POST',
    }),

  deleteNook: (id) =>
    apiRequest(`/nooks/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
};

// Aliased meetingApi for existing UI components
export const meetingApi = {
  createMeeting: (data = {}) => nookApi.createNook(data),
  getMeeting: (roomId) => nookApi.getNook(roomId),
  getLiveMeetings: () => nookApi.getNooks(),
  getMyMeetings: () => nookApi.getNooks(),
  joinMeeting: (roomId) => nookApi.joinNook(roomId),
  leaveMeeting: (roomId) => nookApi.leaveNook(roomId),
  deleteMeeting: (roomId) => nookApi.deleteNook(roomId),
  endMeeting: (roomId) => nookApi.deleteNook(roomId),

  // File Sharing stubs
  getFiles: (roomId) =>
    apiRequest(`/meetings/${encodeURIComponent(roomId)}/files`, {
      method: 'GET',
    }),

  uploadFile: (roomId, fileFormData) =>
    apiRequest(`/meetings/${encodeURIComponent(roomId)}/files`, {
      method: 'POST',
      body: fileFormData,
    }),

  getDownloadUrl: (roomId, fileId) => {
    const token = localStorage.getItem('nix_auth_token');
    return `${API_BASE_URL}/meetings/${encodeURIComponent(roomId)}/files/${encodeURIComponent(fileId)}/download?token=${token}`;
  },
};

export default {
  auth: authApi,
  nook: nookApi,
  meeting: meetingApi,
};
