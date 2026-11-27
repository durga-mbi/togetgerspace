import api from '@/services/api';
import type { AuthData } from '@/types';

interface RegisterPayload {
  name: string;
  username: string;
  email: string;
  password: string;
}

interface LoginPayload {
  email: string;
  password: string;
}

export const authApi = {
  register: async (payload: RegisterPayload): Promise<AuthData> => {
    const res = await api.post<{ data: AuthData }>('/auth/register', payload);
    return res.data.data;
  },

  login: async (payload: LoginPayload): Promise<AuthData> => {
    const res = await api.post<{ data: AuthData }>('/auth/login', payload);
    return res.data.data;
  },

  logout: async (): Promise<void> => {
    await api.post('/auth/logout');
  },

  refresh: async (): Promise<{ accessToken: string }> => {
    const res = await api.post<{ data: { accessToken: string } }>('/auth/refresh');
    return res.data.data;
  },

  me: async (): Promise<AuthData['user']> => {
    const res = await api.get<{ data: { user: AuthData['user'] } }>('/auth/me');
    return res.data.data.user;
  },
};
