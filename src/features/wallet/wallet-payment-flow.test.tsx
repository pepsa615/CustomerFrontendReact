// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { WalletPaymentFlow } from './wallet-payment-flow';
import { walletApi, type WalletOverview } from './api';

vi.mock('./api', () => ({
  walletApi: {
    readiness: vi.fn(),
    beneficiaries: vi.fn(),
    banks: vi.fn(),
    resolve: vi.fn(),
    saveNin: vi.fn(),
    transfer: vi.fn(),
    loyalty: vi.fn(),
    detectNetwork: vi.fn(),
    plans: vi.fn(),
    categories: vi.fn(),
    billers: vi.fn(),
    validateBiller: vi.fn(),
    purchase: vi.fn(),
  },
}));

const api = vi.mocked(walletApi);

const wallet: WalletOverview = {
  id: 'w1',
  currency: 'NGN',
  availableBalance: '100000',
  ledgerBalance: '100000',
  status: 'ACTIVE',
  hasNin: true,
  maskedNin: '*******8901',
  fundingAccount: null,
};

function renderFlow() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <WalletPaymentFlow
          kind="transfer"
          token="token"
          wallet={wallet}
          onSuccess={() => undefined}
        />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('WalletPaymentFlow transfer', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.beneficiaries.mockResolvedValue([]);
    api.banks.mockResolvedValue([]);
    api.readiness.mockResolvedValue({
      kycComplete: false,
      phoneVerified: true,
      pinSet: true,
      transactionReady: false,
      ninVerified: true,
    });
  });

  afterEach(() => cleanup());

  it('hides the PIN setup link when a PIN is already set', async () => {
    renderFlow();
    await waitFor(() => expect(api.readiness).toHaveBeenCalled());
    expect(screen.queryByText('Set up your transaction PIN')).toBeNull();
  });

  it('shows the PIN setup link only when no PIN is set', async () => {
    api.readiness.mockResolvedValue({
      phoneVerified: true,
      pinSet: false,
      transactionReady: false,
      ninVerified: true,
    });
    renderFlow();
    expect(await screen.findByText('Set up your transaction PIN')).toBeTruthy();
  });

  it('caps narration at 140 chars and shows it on review', async () => {
    api.resolve.mockResolvedValue({
      accountNumber: '0123456789',
      accountName: 'Ada Lovelace',
      bankCode: '',
      bankName: 'Pepsa',
    });
    renderFlow();

    fireEvent.change(screen.getByPlaceholderText('10 digit account number'), {
      target: { value: '0123456789' },
    });
    expect(await screen.findByText('Ada Lovelace')).toBeTruthy();

    fireEvent.change(screen.getByPlaceholderText('Enter Amount in Figure'), {
      target: { value: '5000' },
    });
    const narration = screen.getByPlaceholderText(
      'What is this transfer for?',
    ) as HTMLInputElement;
    expect(narration.maxLength).toBe(140);
    fireEvent.change(narration, { target: { value: 'x'.repeat(200) } });
    expect(narration.value).toHaveLength(140);

    fireEvent.change(narration, { target: { value: 'Rent for June' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

    expect(await screen.findByText('Narration')).toBeTruthy();
    expect(screen.getByText('Rent for June')).toBeTruthy();
  });

  it('surfaces account resolve errors with the backend detail', async () => {
    api.resolve.mockRejectedValue(new Error('Account not found'));
    renderFlow();

    fireEvent.change(screen.getByPlaceholderText('10 digit account number'), {
      target: { value: '0123456789' },
    });

    expect(
      await screen.findByText(
        'We could not verify this account: Account not found',
      ),
    ).toBeTruthy();
  });

  it('names the missing field instead of a generic message', async () => {
    renderFlow();
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(
      await screen.findByText('Enter the 10-digit account number to continue.'),
    ).toBeTruthy();
    expect(
      screen.queryByText('Complete all required fields to continue.'),
    ).toBeNull();
  });
});
