import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { walletApi } from './api';
import { transactionGatePath } from '../identity/registration-flow';
import { transactionReadinessQueryKey } from '../identity/use-transaction-readiness';

export function useTransactionGate(token: string, active: boolean) {
  const navigate = useNavigate();
  const [mountedAt] = useState(() => Date.now());
  const readiness = useQuery({
    queryKey: transactionReadinessQueryKey,
    queryFn: () => walletApi.readiness(token),
    enabled: Boolean(token) && active,
    // Never redirect on the 30s-stale cache (the PIN-setup bounce): always
    // re-check on mount and wait for that fetch before deciding below.
    refetchOnMount: 'always',
  });

  const { data, dataUpdatedAt, isFetching } = readiness;
  useEffect(() => {
    if (!active || !data || isFetching) return;
    // Only act on data fetched since this gate mounted. If the re-check
    // failed, the cache may predate a just-completed phone/PIN setup, so
    // stay put and let the payment attempt surface any backend error.
    if (dataUpdatedAt < mountedAt) return;
    const path = transactionGatePath(data);
    if (path) navigate(path, { replace: true });
  }, [active, data, dataUpdatedAt, isFetching, mountedAt, navigate]);

  return readiness;
}
