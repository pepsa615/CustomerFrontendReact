import type { IdentityUser } from '../../contexts/auth-context';

/**
 * Contract for GET /account/transaction-readiness.
 *
 * Two backend shapes are supported while the phone+NIN rule rolls out:
 * - legacy: { kycComplete, phoneVerified, pinSet, transactionReady }, where
 *   kycComplete meant selfie + GPS + identity consent;
 * - current: the same fields plus ninVerified, with phone + NIN enough to
 *   transact. kycComplete may still be present (or may be dropped).
 *
 * The frontend therefore never gates on kycComplete alone: selfie, GPS and
 * consent must not block a transaction. See isTransactionReady /
 * transactionGatePath for the defensive interpretation.
 */
export type TransactionReadiness = {
  kycComplete?: boolean;
  phoneVerified: boolean;
  pinSet: boolean;
  transactionReady: boolean;
  ninVerified?: boolean;
};

/** Touch-first narrow viewports follow the full mobile KYC path. */
export function prefersNativeOnboarding() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(pointer: coarse)').matches &&
    window.matchMedia('(max-width: 767px)').matches
  );
}

/**
 * Whether the user may transact, as far as the frontend gate is concerned.
 * The backend's composite transactionReady wins when true. Otherwise a
 * verified phone + set PIN is enough, provided NIN is not known to be
 * unverified; a legacy kycComplete=false (selfie/GPS/consent outstanding)
 * does not block. The backend remains the authority and can still reject.
 */
export function isTransactionReady(readiness: TransactionReadiness) {
  if (readiness.transactionReady) return true;
  return (
    readiness.phoneVerified &&
    readiness.pinSet &&
    readiness.ninVerified !== false
  );
}

/**
 * Where the transaction gate should send the user, or null to let them stay.
 * Only phone/PIN gaps redirect to transaction setup. A missing NIN is
 * collected inside the payment flow, and selfie/GPS/consent never redirect.
 */
export function transactionGatePath(
  readiness: TransactionReadiness,
): '/app/security/transaction' | null {
  if (!readiness.phoneVerified || !readiness.pinSet) {
    return '/app/security/transaction';
  }
  return null;
}

export function nextSetupPath(
  user: IdentityUser,
  readiness: TransactionReadiness,
) {
  if (!user.emailVerified) return '/auth/verify-email';
  if (!readiness.phoneVerified) return '/auth/setup/phone';
  if (!readiness.pinSet) return '/auth/setup/pin';
  return '/app';
}
