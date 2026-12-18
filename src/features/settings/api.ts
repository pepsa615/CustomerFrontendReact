import { apiRequest } from '../../api/client';

export type AccountProfile = { id:string; fullName:string; email:string; phone:string; dob:string; gender:'MALE'|'FEMALE'|'OTHER'; emailVerified:boolean; phoneVerified:boolean; accountNumber:string|null; hasNin:boolean; maskedNin:string|null };
export type ReferralStatus = 'pending' | 'active' | 'completed';
export type ReferralItem = {
  id: string;
  firstName: string;
  status: ReferralStatus;
  amountPoints: number;
  amountNgn: number;
  /** @deprecated prefer amountNgn */
  amount?: number;
  progress: { spent: number; required: number } | null;
  createdAt: string;
};
export type CreditBalance = {
  balancePoints: number;
  heldPoints: number;
  availablePoints: number;
  pointsToNgnRate: number;
  availableNgn: number;
  currency: string;
};
export type ReferralProgramInfo = {
  enabled: boolean;
  rewardPoints: number;
  thresholdNgn: number;
  pointsToNgnRate: number;
  spendCapNgn: number | null;
  spentNgn: number;
  endsAt: string | null;
};
export type ReferralsResponse = {
  referralCode: string;
  referralLink?: string;
  credits: CreditBalance;
  program: ReferralProgramInfo;
  summary: {
    totalReferrals: number;
    pendingReferrals: number;
    activeReferrals: number;
    completedReferrals: number;
    totalEarningsPoints: number;
    totalEarningsNgn: number;
    currency: string;
  };
  referrals: ReferralItem[];
  nextCursor: string | null;
};
export type ValidateCodeResult =
  | { valid: true; type: 'user' }
  | { valid: true; type: 'company'; bonusAmount: number; currency: string }
  | { valid: false; reason?: string };

const auth = (token:string) => ({ authorization: `Bearer ${token}` });
export const settingsApi = {
  profile: (token:string) => apiRequest<AccountProfile>('/account/profile', { headers: auth(token) }),
  updateProfile: (token:string, fullName:string) => apiRequest<AccountProfile>('/account/profile', { method:'PATCH', headers:auth(token), body:JSON.stringify({fullName}) }),
  changePassword: (token:string, currentPassword:string, newPassword:string) => apiRequest('/account/password/change', { method:'POST', headers:auth(token), body:JSON.stringify({currentPassword,newPassword}) }),
  changePin: (token:string, currentPin:string, newPin:string) => apiRequest('/account/transaction-pin/change', { method:'POST', headers:auth(token), body:JSON.stringify({currentPin,newPin,confirmPin:newPin}) }),
  requestPinReset: (token:string) => apiRequest('/account/transaction-pin/reset/request', { method:'POST', headers:auth(token), body:'{}' }),
  resetPin: (token:string, code:string, newPin:string) => apiRequest('/account/transaction-pin/reset/confirm', { method:'POST', headers:auth(token), body:JSON.stringify({code,newPin,confirmPin:newPin}) }),
  requestDeactivation: (token:string) => apiRequest('/account/deactivation/request', { method:'POST', headers:auth(token), body:'{}' }),
  referrals: (token:string, { cursor, limit = 10 }: { cursor?: string | null; limit?: number } = {}) => {
    const params = new URLSearchParams({ limit: String(limit) });
    if (cursor) params.set('cursor', cursor);
    return apiRequest<ReferralsResponse>(`/referrals?${params}`, { headers: auth(token) });
  },
  validateCode: (code: string) =>
    apiRequest<ValidateCodeResult>(`/referrals/validate/${encodeURIComponent(code)}`),
  deactivate: (token:string, code:string) => apiRequest('/account/deactivation/confirm', { method:'POST', headers:auth(token), body:JSON.stringify({code}) }),
};
