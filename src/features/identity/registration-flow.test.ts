import { describe, expect, it } from 'vitest';
import {
  isTransactionReady,
  nextSetupPath,
  transactionGatePath,
  type TransactionReadiness,
} from './registration-flow';
import type { IdentityUser } from '../../contexts/auth-context';

const user: IdentityUser = {
  id: 'u1',
  fullName: 'Test User',
  email: 'test@example.com',
  phone: '08030000000',
  emailVerified: true,
  phoneVerified: true,
  onboardingStatus: 'COMPLETE',
};

const ready: TransactionReadiness = {
  kycComplete: true,
  phoneVerified: true,
  pinSet: true,
  transactionReady: true,
  ninVerified: true,
};

describe('transaction gate readiness', () => {
  it('lets a fully ready user stay', () => {
    expect(transactionGatePath(ready)).toBeNull();
    expect(isTransactionReady(ready)).toBe(true);
  });

  it('does not gate on legacy kycComplete when phone, PIN and NIN are done', () => {
    const legacyKycIncomplete = {
      ...ready,
      kycComplete: false,
      transactionReady: false,
    };
    expect(transactionGatePath(legacyKycIncomplete)).toBeNull();
    expect(isTransactionReady(legacyKycIncomplete)).toBe(true);
  });

  it('does not gate on kycComplete on the legacy shape without ninVerified', () => {
    const legacy: TransactionReadiness = {
      kycComplete: false,
      phoneVerified: true,
      pinSet: true,
      transactionReady: false,
    };
    expect(transactionGatePath(legacy)).toBeNull();
    expect(isTransactionReady(legacy)).toBe(true);
  });

  it('redirects to transaction setup when phone or PIN is missing', () => {
    expect(transactionGatePath({ ...ready, phoneVerified: false })).toBe(
      '/app/security/transaction',
    );
    expect(transactionGatePath({ ...ready, pinSet: false })).toBe(
      '/app/security/transaction',
    );
    expect(
      isTransactionReady({ ...ready, transactionReady: false, pinSet: false }),
    ).toBe(false);
  });

  it('keeps the user in the flow when only NIN is outstanding', () => {
    const ninOutstanding = {
      ...ready,
      transactionReady: false,
      ninVerified: false,
    };
    // No redirect loop: the payment flow collects the NIN inline.
    expect(transactionGatePath(ninOutstanding)).toBeNull();
    expect(isTransactionReady(ninOutstanding)).toBe(false);
  });

  it('trusts a backend transactionReady=true', () => {
    expect(
      isTransactionReady({ ...ready, kycComplete: false, ninVerified: false }),
    ).toBe(true);
  });
});

describe('nextSetupPath', () => {
  it('no longer forces the selfie step after phone and PIN', () => {
    expect(
      nextSetupPath(user, {
        ...ready,
        kycComplete: false,
        transactionReady: false,
      }),
    ).toBe('/app');
  });

  it('still routes email, phone and PIN gaps in order', () => {
    expect(nextSetupPath({ ...user, emailVerified: false }, ready)).toBe(
      '/auth/verify-email',
    );
    expect(nextSetupPath(user, { ...ready, phoneVerified: false })).toBe(
      '/auth/setup/phone',
    );
    expect(nextSetupPath(user, { ...ready, pinSet: false })).toBe(
      '/auth/setup/pin',
    );
  });
});
