/** pepsa-pay accepts an optional narration of 1-140 chars; "" is rejected. */
export const MAX_NARRATION_LENGTH = 140;

/** Trimmed narration, or undefined when blank so the field is omitted. */
export function narrationValue(narration: string): string | undefined {
  const trimmed = narration.trim().slice(0, MAX_NARRATION_LENGTH);
  return trimmed ? trimmed : undefined;
}

/** Payload fragment: `{ narration }` when present, `{}` when blank. */
export function narrationPayload(
  narration: string,
): { narration: string } | Record<string, never> {
  const value = narrationValue(narration);
  return value ? { narration: value } : {};
}

/** Specific, user-facing message for a failed account-name resolve. */
export function resolveErrorMessage(cause: unknown): string {
  const detail = cause instanceof Error && cause.message ? cause.message : '';
  const base =
    'We could not verify this account. Check the account number and bank, then try again.';
  return detail && detail !== 'Request failed'
    ? `We could not verify this account: ${detail}`
    : base;
}

export type TransferFormState = {
  scope: 'internal' | 'external';
  accountNumber: string;
  accountName: string;
  amount: string;
  bankCode: string;
  resolveError?: string;
  needsNin?: boolean;
  nin?: string;
};

/**
 * First specific validation problem with the transfer form, or null when it
 * can continue. Names the missing/invalid field instead of a generic
 * "complete all required fields".
 */
export function transferValidationMessage(
  form: TransferFormState,
): string | null {
  if (form.scope === 'external' && !form.bankCode) {
    return 'Select the recipient bank to continue.';
  }
  if (!/^\d{10}$/.test(form.accountNumber)) {
    return 'Enter the 10-digit account number to continue.';
  }
  if (form.resolveError) return form.resolveError;
  if (!form.accountName) {
    return 'Wait for the account name to be verified, or check the account number and bank.';
  }
  if (!(Number(form.amount) > 0)) {
    return 'Enter an amount greater than zero to continue.';
  }
  if (form.needsNin && !/^\d{11}$/.test(form.nin ?? '')) {
    return 'Enter your 11-digit National Identification Number (NIN) to continue.';
  }
  return null;
}
