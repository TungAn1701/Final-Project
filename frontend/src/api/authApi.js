import axiosClient from './axiosClient';

export const authApi = {
  // Unified Login endpoint: POST /api/v1/auth/login (Role is auto-detected from account on backend)
  login: async (username, password, role = '') => {
    const payload = {
      username,
      password,
    };
    if (role && role.trim()) {
      payload.role = role.trim().toUpperCase();
    }
    const response = await axiosClient.post('/auth/login', payload);
    return response.data;
  },

  // Standard Customer Self-Registration: POST /api/v1/auth/register
  register: async ({ fullName, username, contact, password }) => {
    const response = await axiosClient.post('/auth/register', {
      fullName,
      username,
      contact,
      password,
    });
    return response.data;
  },

  // Validate token: GET /api/v1/auth/validate
  validateToken: async (token) => {
    const response = await axiosClient.get(`/auth/validate?token=${token}`);
    return response.data;
  },

  // Logout & revoke token in Redis blacklist: POST /api/v1/auth/logout
  logout: async () => {
    const response = await axiosClient.post('/auth/logout');
    return response.data;
  },

  // Health check endpoint
  checkGatewayHealth: async () => {
    try {
      const response = await axiosClient.get('/health', { baseURL: '' });
      return response.data;
    } catch {
      return { status: 'OFFLINE' };
    }
  },
};
