import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Check, ChevronLeft, ChevronRight, Copy } from 'lucide-react';
import {
  Button,
  Card,
  Dialog,
  EmptyState,
  ErrorState,
  Skeleton,
} from '../../components/ui';
import { cn } from '../../utils/cn';
import { label } from '../wallet/wallet-format';
import { settingsApi, type ReferralItem } from './api';
import { copyText, referralLinks } from './referral-links';

const PAGE_SIZE = 10;

function formatMoney(amount: number, currency = 'NGN') {
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency }).format(
    amount,
  );
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function CopyLinkButton({
  text,
  children,
  variant = 'primary',
  disabled,
}: {
  text: string;
  children: string;
  variant?: 'primary' | 'secondary';
  disabled?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  async function onClick() {
    if (!text || !(await copyText(text))) return;
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <Button
      type="button"
      variant={variant}
      className="h-11 gap-2"
      disabled={disabled || !text}
      onClick={onClick}
    >
      {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
      {copied ? 'Copied!' : children}
    </Button>
  );
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={cn(
        'inline-flex rounded-full px-2.5 py-1 text-xs font-semibold',
        status === 'completed' && 'bg-success/10 text-success',
        status === 'active' && 'bg-primary-soft text-primary',
        status !== 'completed' && status !== 'active' && 'bg-surface-muted text-muted',
      )}
    >
      {label(status)}
    </span>
  );
}

function ProgressCell({
  referral,
  currency,
}: {
  referral: ReferralItem;
  currency: string;
}) {
  if (!referral.progress) {
    return <span className="text-xs text-muted">Signup bonus</span>;
  }
  const { spent, required } = referral.progress;
  const percent =
    referral.status === 'completed'
      ? 100
      : required > 0
        ? Math.min(100, Math.round((spent / required) * 100))
        : 0;
  return (
    <div className="min-w-36">
      <div
        className="h-1.5 overflow-hidden rounded-full bg-surface-muted"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <div className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
      </div>
      <p className="mt-1 text-xs text-muted">
        {formatMoney(spent || 0, currency)} / {formatMoney(required || 0, currency)}
      </p>
    </div>
  );
}

function codeIssueMessage(reason?: string) {
  switch (reason) {
    case 'disabled':
      return 'The referral program is currently paused.';
    case 'not_started':
      return 'This referral program has not started yet.';
    case 'ended':
      return 'This referral offer has ended.';
    case 'cap_reached':
      return 'Referral rewards are fully issued for now.';
    default:
      return 'This code is invalid or no longer available.';
  }
}

export function ReferralsSection({ token }: { token: string }) {
  const [rulesOpen, setRulesOpen] = useState(false);
  // Cursor pagination: cursors[i] is the cursor used to load page i.
  const [cursors, setCursors] = useState<(string | null)[]>([null]);
  const [page, setPage] = useState(0);

  const query = useQuery({
    queryKey: ['referrals', cursors[page]],
    queryFn: () =>
      settingsApi.referrals(token, { cursor: cursors[page], limit: PAGE_SIZE }),
    enabled: Boolean(token),
    placeholderData: (previous) => previous, // keep old rows while the next page loads
  });

  const data = query.data;
  const summary = data?.summary;
  const credits = data?.credits;
  const program = data?.program;
  const currency = summary?.currency ?? 'NGN';
  const code = data?.referralCode ?? '';
  const hasNext = Boolean(data?.nextCursor);
  const rate = program?.pointsToNgnRate ?? credits?.pointsToNgnRate ?? 1;

  function next() {
    const cursor = data?.nextCursor;
    if (!cursor) return;
    setCursors((prev) => [...prev.slice(0, page + 1), cursor]);
    setPage(page + 1);
  }

  const stats: [string, number | undefined][] = [
    ['Invitees', summary?.totalReferrals],
    ['Pending', summary?.pendingReferrals],
    ['Active', summary?.activeReferrals],
    ['Completed', summary?.completedReferrals],
  ];

  return (
    <>
      <div className="grid max-w-4xl gap-6">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,.9fr)]">
          <Card className="bg-gradient-to-br from-primary to-primary/85 text-primary-foreground">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm opacity-90">Pepsa Credits balance</p>
                <p className="mt-1 text-3xl font-black">
                  {credits
                    ? `${credits.availablePoints.toLocaleString()} pts`
                    : '—'}
                </p>
                <p className="mt-1 text-sm opacity-90">
                  {credits
                    ? `${formatMoney(credits.availableNgn, currency)} · ${rate} pt = ₦${rate}`
                    : null}
                </p>
              </div>
              <Button
                type="button"
                variant="secondary"
                className="border-white/30 bg-white/15 text-white hover:bg-white/25"
                onClick={() => setRulesOpen(true)}
              >
                Rules
              </Button>
            </div>
            <div className="mt-4 rounded-xl bg-white/10 px-3 py-2 text-xs">
              Credits are for Pepsa orders and airtime/data only — not withdrawable cash.
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 border-t border-white/25 pt-4 text-sm sm:grid-cols-4">
              {stats.map(([name, value]) => (
                <div key={name}>
                  <p className="opacity-80">{name}</p>
                  <p className="text-lg font-bold">{value ?? '—'}</p>
                </div>
              ))}
            </div>
            <p className="mt-4 text-sm opacity-90">
              Lifetime earned:{' '}
              {summary
                ? `${summary.totalEarningsPoints.toLocaleString()} pts (${formatMoney(summary.totalEarningsNgn, currency)})`
                : '—'}
            </p>
          </Card>

          <Card>
            <h2 className="font-bold text-primary">Invite friends to Pepsa, earn credits</h2>
            <p className="mt-2 text-sm text-muted">
              Share your link. You earn Pepsa Credits when a friend verifies and reaches the
              qualifying spend
              {program ? ` (₦${program.thresholdNgn.toLocaleString()})` : ''}.
              Reward: {program?.rewardPoints ?? '—'} pts each.
            </p>
            <div className="mt-5 grid gap-3">
              <CopyLinkButton text={code ? referralLinks.invite(code) : ''}>
                Copy invite link
              </CopyLinkButton>
              {code ? (
                <p className="text-center text-xs text-muted">
                  Invitation code <span className="font-semibold">{code}</span>
                </p>
              ) : null}
            </div>
          </Card>
        </div>

        <Card>
          <h2 className="font-bold">Your referrals</h2>
          {query.isLoading ? (
            <div className="mt-4 grid gap-3">
              {Array.from({ length: 4 }, (_, i) => (
                <Skeleton key={i} className="h-10" />
              ))}
            </div>
          ) : query.isError ? (
            <div className="mt-4">
              <ErrorState message={query.error.message} retry={() => void query.refetch()} />
            </div>
          ) : data && data.referrals.length === 0 && page === 0 ? (
            <div className="mt-4">
              <EmptyState
                title="No referrals yet"
                description="Friends who sign up with your link will show up here."
              />
            </div>
          ) : (
            <>
              <div className={cn('mt-4 overflow-x-auto', query.isPlaceholderData && 'opacity-60')}>
                <table className="w-full min-w-[36rem] text-left text-sm">
                  <thead className="text-xs uppercase text-muted">
                    <tr className="border-b">
                      <th className="py-3 pr-4 font-semibold">Name</th>
                      <th className="py-3 pr-4 font-semibold">Status</th>
                      <th className="py-3 pr-4 font-semibold">Progress</th>
                      <th className="py-3 pr-4 text-right font-semibold">Reward</th>
                      <th className="py-3 text-right font-semibold">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {data?.referrals.map((r) => (
                      <tr key={r.id}>
                        <td className="py-3 pr-4 font-medium">{r.firstName}</td>
                        <td className="py-3 pr-4">
                          <StatusBadge status={r.status} />
                        </td>
                        <td className="py-3 pr-4">
                          <ProgressCell referral={r} currency={currency} />
                        </td>
                        <td className="py-3 pr-4 text-right font-semibold">
                          {r.amountPoints.toLocaleString()} pts
                          <span className="mt-0.5 block text-xs font-normal text-muted">
                            {formatMoney(r.amountNgn, currency)}
                          </span>
                        </td>
                        <td className="whitespace-nowrap py-3 text-right text-muted">
                          {formatDate(r.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {page > 0 || hasNext ? (
                <div className="mt-4 flex items-center justify-between gap-3">
                  <Button
                    variant="secondary"
                    className="min-h-10 gap-1 px-3"
                    disabled={page === 0 || query.isPlaceholderData}
                    onClick={() => setPage(page - 1)}
                  >
                    <ChevronLeft className="size-4" /> Previous
                  </Button>
                  <span className="text-sm text-muted">Page {page + 1}</span>
                  <Button
                    variant="secondary"
                    className="min-h-10 gap-1 px-3"
                    disabled={!hasNext || query.isPlaceholderData}
                    onClick={next}
                  >
                    Next <ChevronRight className="size-4" />
                  </Button>
                </div>
              ) : null}
            </>
          )}
        </Card>
      </div>

      <Dialog
        open={rulesOpen}
        title="Referral rules"
        onClose={() => setRulesOpen(false)}
        panelClassName="sm:max-w-lg"
      >
        <ul className="list-disc space-y-3 pl-5 text-sm text-muted">
          <li>Only verified Pepsa customers can refer others.</li>
          <li>Each customer receives a unique referral link.</li>
          <li>Self-registration and duplicate accounts are disqualified.</li>
          <li>
            A referral completes when the invitee verifies their account and reaches the
            required qualifying spend on orders or airtime/data.
          </li>
          <li>
            Rewards are Pepsa Credits (points), not wallet cash. Use them on Pepsa orders and
            airtime/data — they cannot be withdrawn or transferred to bank.
          </li>
          <li>
            1 credit point equals ₦{rate} at the current program rate.
          </li>
        </ul>
        <p className="mt-4 text-xs text-muted">{codeIssueMessage()}</p>
      </Dialog>
    </>
  );
}
