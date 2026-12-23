import { useQuery, type QueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../api/client';
import type { TransactionReadiness } from './registration-flow';

export const transactionReadinessQueryKey = ['transaction-readiness'] as const;

export function fetchTransactionReadiness(token: string) {
  return apiRequest<TransactionReadiness>('/account/transaction-readiness', {
    headers: { authorization: `Bearer ${token}` },
  });
}

export function useTransactionReadiness(token: string | undefined) {
  return useQuery({
    queryKey: transactionReadinessQueryKey,
    enabled: Boolean(token),
    // Readiness decides redirects, so never trust the 30s global staleTime:
    // always re-check on mount instead of bouncing on a cached pinSet:false.
    refetchOnMount: 'always',
    queryFn: () => fetchTransactionReadiness(token as string),
  });
}

/**
 * Bring the cached readiness in line after phone verification or PIN setup,
 * before navigating anywhere the gate guards.
 *
 * The known fact (e.g. pinSet: true) is patched into the cache first so no
 * reader can see the pre-change value, then a fresh copy is fetched and
 * awaited. If that fetch fails the patch stays: the mutation already
 * succeeded, so the patched value is more truthful than the stale cache.
 * Returns the readiness now in cache, if any.
 */
export async function syncTransactionReadiness(
  queryClient: QueryClient,
  token: string,
  patch: Partial<TransactionReadiness>,
): Promise<TransactionReadiness | undefined> {
  queryClient.setQueryData<TransactionReadiness>(
    transactionReadinessQueryKey,
    (current) => (current ? { ...current, ...patch } : current),
  );
  try {
    return await queryClient.fetchQuery({
      queryKey: transactionReadinessQueryKey,
      queryFn: () => fetchTransactionReadiness(token),
      staleTime: 0,
    });
  } catch {
    await queryClient.invalidateQueries({
      queryKey: transactionReadinessQueryKey,
    });
    return queryClient.getQueryData<TransactionReadiness>(
      transactionReadinessQueryKey,
    );
  }
}
