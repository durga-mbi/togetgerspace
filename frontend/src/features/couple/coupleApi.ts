import api from '@/services/api';
import type { CoupleData, InviteData } from '@/types';

export const coupleApi = {
  generateInvite: async (): Promise<InviteData> => {
    const res = await api.post<{ data: InviteData }>('/couple/invite');
    return res.data.data;
  },

  acceptInvite: async (code: string): Promise<{ roomId: string }> => {
    const res = await api.post<{ data: { roomId: string } }>('/couple/accept', { code });
    return res.data.data;
  },

  getCouple: async (): Promise<CoupleData> => {
    const res = await api.get<{ data: CoupleData }>('/couple');
    return res.data.data;
  },
};
