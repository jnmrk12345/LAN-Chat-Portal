import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

let isRefreshing = false;
let failedQueue: any[] = [];

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (token) {
      prom.resolve(token);
    } else {
      prom.reject(error);
    }
  });

  failedQueue = [];
};

// Add token to requests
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

// Intercept responses for token refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 403 && !originalRequest._retry && originalRequest.url !== '/auth/refresh') {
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
        // Invalidate session
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        window.location.href = '/login';
        return Promise.reject(error);
      }

      try {
        const response = await axios.post('/api/auth/refresh', { refreshToken });
        const { accessToken } = response.data;

        localStorage.setItem('accessToken', accessToken);
        api.defaults.headers.common.Authorization = `Bearer ${accessToken}`;
        originalRequest.headers.Authorization = `Bearer ${accessToken}`;

        processQueue(null, accessToken);
        isRefreshing = false;

        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        isRefreshing = false;
        // Clean local state and redirect to login
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        localStorage.removeItem('user');
        window.location.href = '/login';
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

// API endpoints
export const authAPI = {
  register: (data: any) => api.post('/auth/register', data),
  login: (data: any) => api.post('/auth/login', data),
  refresh: (refreshToken: string) => api.post('/auth/refresh', { refreshToken }),
  logout: (refreshToken: string) => api.post('/auth/logout', { refreshToken }),
};

export const usersAPI = {
  getAll: () => api.get('/users'),
  getById: (id: number) => api.get(`/users/${id}`),
  updateProfile: (data: { displayName?: string; username?: string; email?: string }) =>
    api.put('/users/profile', data),
  uploadAvatar: (formData: FormData) =>
    api.post('/users/avatar', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  changePassword: (data: { currentPassword: string; newPassword: string }) =>
    api.put('/users/password', data),
};

export const roomsAPI = {
  getAll: () => api.get('/rooms'),
  create: (data: { name: string; isGroup: boolean; memberIds: number[] }) => api.post('/rooms', data),
  join: (roomId: number) => api.post(`/rooms/${roomId}/join`),
  leave: (roomId: number) => api.post(`/rooms/${roomId}/leave`),
};

export const messagesAPI = {
  getRoomMessages: (roomId: number, page: number = 1, limit: number = 50) =>
    api.get(`/messages/${roomId}?page=${page}&limit=${limit}`),
};

export const filesAPI = {
  upload: (formData: FormData, onUploadProgress?: (progressEvent: any) => void) =>
    api.post('/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress,
    }),
  getDownloadUrl: (fileId: number) => `/api/files/${fileId}/download`,
};

export const adminAPI = {
  getStats: () => api.get('/admin/stats'),
  getUsers: () => api.get('/admin/users'),
  getRooms: () => api.get('/admin/rooms'),
  getNetworkInfo: () => api.get('/admin/network-info'),
  deleteUser: (id: number) => api.delete(`/admin/users/${id}`),
  deleteRoom: (id: number) => api.delete(`/admin/rooms/${id}`),
  updateUserRole: (id: number, role: string) => api.patch(`/admin/users/${id}/role`, { role }),
  toggleAdmin: (id: number) => api.patch(`/admin/users/${id}/toggle-admin`),
  updateUserDetails: (id: number, data: { displayName?: string; username?: string; email?: string; password?: string }) => api.put(`/admin/users/${id}`, data),

  // Menu Customization (shops)
  createShop: (data: { name: string; slug?: string; logoEmoji?: string; brandColor: string }) => api.post('/admin/menu/shops', data),
  updateShop: (id: number, data: { name?: string; logoEmoji?: string; brandColor?: string }) => api.patch(`/admin/menu/shops/${id}`, data),
  deleteShop: (id: number) => api.delete(`/admin/menu/shops/${id}`),

  // Menu Customization (categories)
  createCategory: (data: { shopId: number; name: string; sortOrder?: number }) => api.post('/admin/menu/categories', data),
  updateCategory: (id: number, data: { name?: string; sortOrder?: number }) => api.patch(`/admin/menu/categories/${id}`, data),
  deleteCategory: (id: number) => api.delete(`/admin/menu/categories/${id}`),

  // Menu Customization (items)
  createMenuItem: (data: { categoryId: number; name: string; price: number; description?: string; emoji?: string; isAvailable?: boolean }) => api.post('/admin/menu/items', data),
  deleteMenuItem: (id: number) => api.delete(`/admin/menu/items/${id}`),

  // Menu Customization (addons)
  createAddon: (data: { name: string; price: number; emoji?: string }) => api.post('/admin/menu/addons', data),
  updateAddon: (id: number, data: { name?: string; price?: number; emoji?: string }) => api.patch(`/admin/menu/addons/${id}`, data),
  deleteAddon: (id: number) => api.delete(`/admin/menu/addons/${id}`),

  // Menu Customization (sizes)
  createSize: (data: { name: string; priceAdjustment: number }) => api.post('/admin/menu/sizes', data),
  updateSize: (id: number, data: { name?: string; priceAdjustment?: number }) => api.patch(`/admin/menu/sizes/${id}`, data),
  deleteSize: (id: number) => api.delete(`/admin/menu/sizes/${id}`),

  // Menu Customization (sugar levels)
  createSugarLevel: (data: { name: string }) => api.post('/admin/menu/sugar-levels', data),
  updateSugarLevel: (id: number, data: { name: string }) => api.patch(`/admin/menu/sugar-levels/${id}`, data),
  deleteSugarLevel: (id: number) => api.delete(`/admin/menu/sugar-levels/${id}`),

  // Menu Customization (ice levels)
  createIceLevel: (data: { name: string }) => api.post('/admin/menu/ice-levels', data),
  updateIceLevel: (id: number, data: { name: string }) => api.patch(`/admin/menu/ice-levels/${id}`, data),
  deleteIceLevel: (id: number) => api.delete(`/admin/menu/ice-levels/${id}`),
};

export const ordersAPI = {
  getMenu: () => api.get('/orders/menu'),
  getShopMenu: (shopSlug: string) => api.get(`/orders/menu/${shopSlug}`),
  getAddons: () => api.get('/orders/addons'),
  getSizes: () => api.get('/orders/sizes'),
  getSugarLevels: () => api.get('/orders/sugar-levels'),
  getIceLevels: () => api.get('/orders/ice-levels'),
  createOrder: (data: {
    items: {
      menuItemId: number;
      quantity: number;
      size: string;
      sugarLevel: string;
      iceLevel: string;
      addons: { id: number; name: string; price: number }[];
    }[];
    notes?: string;
    customerName: string;
  }) => api.post('/orders', data),
  getOrders: (status?: string) => api.get('/orders', { params: status ? { status } : {} }),
  getOrder: (id: number) => api.get(`/orders/${id}`),
  updateStatus: (id: number, status: string, adminNote?: string) => api.patch(`/orders/${id}/status`, { status, adminNote }),
  updateNote: (id: number, adminNote: string) => api.patch(`/orders/${id}/note`, { adminNote }),
  cancelOrder: (id: number) => api.delete(`/orders/${id}`),
  getStats: () => api.get('/orders/stats/summary'),
};

export default api;
