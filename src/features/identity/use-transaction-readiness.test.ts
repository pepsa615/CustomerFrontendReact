import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../api/client';
import {
  syncTransactionReadiness,
  transactionReadinessQueryKey,
} from './use-transaction-readiness';
import {
  transactionGatePath,
  type TransactionReadiness,
} from './registration-flow';

vi.mock('../../api/client', () => ({ apiRequest: vi.fn() }));

const apiRequestMock = vi.mocked(apiRequest);

const staleCache: TransactionReadiness = {
  kycComplete: false,
  phoneVerified: true,
  pinSet: false,
  transactionReady: false,
  ninVerified: true,
};

function clientWithStaleCache() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 30_000 } },
  });
  client.setQueryData(transactionReadinessQueryKey, staleCache);
  return client;
}

describe('syncTransactionReadiness', () => {
  beforeEach(() => {
    apiRequestMock.mockReset();
  });

  it('replaces the stale pinSet:false cache so the gate does not bounce back', async () => {
    const fresh: TransactionReadiness = {
      ...staleCache,
      pinSet: true,
      transactionReady: true,
    };
    apiRequestMock.mockResolvedValue(fresh);
    const client = clientWithStaleCache();
    expect(
      transactionGatePath(
        client.getQueryData<TransactionReadiness>(
          transactionReadinessQueryKey,
        ) as TransactionReadiness,
      ),
    ).toBe('/app/security/transaction');

    const result = await syncTransactionReadiness(client, 'token', {
      phoneVerified: true,
      pinSet: true,
    });

    expect(apiRequestMock).toHaveBeenCalledWith(
      '/account/transaction-readiness',
      { headers: { authorization: 'Bearer token' } },
    );
    expect(result).toEqual(fresh);
    const cached = client.getQueryData<TransactionReadiness>(
      transactionReadinessQueryKey,
    ) as TransactionReadiness;
    expect(cached.pinSet).toBe(true);
    expect(transactionGatePath(cached)).toBeNull();
  });

  it('keeps the patched value when the refetch fails', async () => {
    apiRequestMock.mockRejectedValue(new Error('offline'));
    const client = clientWithStaleCache();

    const result = await syncTransactionReadiness(client, 'token', {
      pinSet: true,
    });

    expect(result?.pinSet).toBe(true);
    const cached = client.getQueryData<TransactionReadiness>(
      transactionReadinessQueryKey,
    ) as TransactionReadiness;
    expect(cached.pinSet).toBe(true);
    expect(transactionGatePath(cached)).toBeNull();
  });

  it('patches phoneVerified after OTP verification', async () => {
    apiRequestMock.mockResolvedValue({
      ...staleCache,
      phoneVerified: true,
    });
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    client.setQueryData(transactionReadinessQueryKey, {
      ...staleCache,
      phoneVerified: false,
    });

    await syncTransactionReadiness(client, 'token', {
      phoneVerified: true,
    });

    expect(
      client.getQueryData<TransactionReadiness>(transactionReadinessQueryKey)
        ?.phoneVerified,
    ).toBe(true);
  });
});
