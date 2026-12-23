import { describe, expect, it } from 'vitest';
import {
  MAX_NARRATION_LENGTH,
  narrationPayload,
  narrationValue,
  resolveErrorMessage,
  transferValidationMessage,
  type TransferFormState,
} from './transfer-form';

describe('narration payload', () => {
  it('omits narration entirely when blank', () => {
    expect(narrationPayload('')).toEqual({});
    expect(narrationPayload('   ')).toEqual({});
    expect('narration' in narrationPayload('')).toBe(false);
    expect(narrationValue('  ')).toBeUndefined();
  });

  it('trims and includes a non-blank narration', () => {
    expect(narrationPayload('  Rent for June  ')).toEqual({
      narration: 'Rent for June',
    });
  });

  it('caps narration at 140 characters', () => {
    const long = 'a'.repeat(200);
    expect(narrationValue(long)).toHaveLength(MAX_NARRATION_LENGTH);
    expect(narrationPayload(long).narration).toHaveLength(140);
  });
});

describe('resolve error surfacing', () => {
  it('includes the backend detail when present', () => {
    expect(resolveErrorMessage(new Error('Account not found'))).toBe(
      'We could not verify this account: Account not found',
    );
  });

  it('falls back to a specific instruction for generic failures', () => {
    expect(resolveErrorMessage(new Error('Request failed'))).toContain(
      'Check the account number and bank',
    );
    expect(resolveErrorMessage('boom')).toContain(
      'Check the account number and bank',
    );
  });
});

describe('transfer validation message', () => {
  const valid: TransferFormState = {
    scope: 'internal',
    accountNumber: '0123456789',
    accountName: 'Ada Lovelace',
    amount: '5000',
    bankCode: '',
  };

  it('accepts a complete internal transfer', () => {
    expect(transferValidationMessage(valid)).toBeNull();
  });

  it('names the bank for external transfers', () => {
    expect(
      transferValidationMessage({ ...valid, scope: 'external' }),
    ).toContain('bank');
    expect(
      transferValidationMessage({
        ...valid,
        scope: 'external',
        bankCode: '058',
      }),
    ).toBeNull();
  });

  it('names the 10-digit account number', () => {
    expect(
      transferValidationMessage({ ...valid, accountNumber: '01234' }),
    ).toContain('10-digit account number');
  });

  it('surfaces the resolve error instead of a generic message', () => {
    expect(
      transferValidationMessage({
        ...valid,
        accountName: '',
        resolveError: 'We could not verify this account: Account not found',
      }),
    ).toBe('We could not verify this account: Account not found');
  });

  it('names the unresolved account name and the amount', () => {
    expect(transferValidationMessage({ ...valid, accountName: '' })).toContain(
      'account name',
    );
    expect(transferValidationMessage({ ...valid, amount: '0' })).toContain(
      'amount greater than zero',
    );
    expect(transferValidationMessage({ ...valid, amount: '' })).toContain(
      'amount greater than zero',
    );
  });

  it('names the NIN when one is required', () => {
    expect(
      transferValidationMessage({ ...valid, needsNin: true, nin: '123' }),
    ).toContain('11-digit');
    expect(
      transferValidationMessage({
        ...valid,
        needsNin: true,
        nin: '12345678901',
      }),
    ).toBeNull();
  });
});
