// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ApiError } from '../../api/client';
import { OrderCreateFlow } from './order-create-flow';
import { orderApi, type Order } from './api';

vi.mock('./api', () => ({
  orderApi: {
    options: vi.fn(),
    uploadMedia: vi.fn(),
    quote: vi.fn(),
    quickQuote: vi.fn(),
    updateDetails: vi.fn(),
    pay: vi.fn(),
  },
  formatMoney: (money: { currency: string; minorUnits: number }) =>
    `${money.currency} ${(money.minorUnits / 100).toFixed(2)}`,
}));
vi.mock('../wallet/api', () => ({
  walletApi: { loyalty: vi.fn() },
}));
vi.mock('../../components/shared/address-search', () => ({
  AddressSearch: ({
    value,
    onChange,
  }: {
    value: string;
    onChange: (value: string) => void;
  }) => (
    <input value={value} onChange={(event) => onChange(event.target.value)} />
  ),
}));

import { walletApi } from '../wallet/api';

const api = vi.mocked(orderApi);
const wallet = vi.mocked(walletApi);

function quotedOrder(
  interstateServiceType: Order['interstateServiceType'],
  minorUnits: number,
): Order {
  return {
    id: `order-${interstateServiceType}`,
    status: 'QUOTED',
    paymentStatus: 'UNPAID',
    deliveryType: 'interstate',
    interstateServiceType,
    orderKind: 'STANDARD',
    pickup: {
      address: '1 Pickup Street, Ibadan',
      city: 'Ibadan',
      state: 'Oyo',
      country: 'Nigeria',
      contactName: 'Sender',
      contactPhone: '08030000001',
    },
    delivery: {
      address: '2 Delivery Street, Lagos',
      city: 'Lagos',
      state: 'Lagos',
      country: 'Nigeria',
      contactName: 'Receiver',
      contactPhone: '08030000002',
    },
    parcel: { category: 'Mail and small parcel' },
    amount: { currency: 'NGN', minorUnits },
    createdAt: '2026-12-24T00:00:00.000Z',
    updatedAt: '2026-12-24T00:00:00.000Z',
  };
}

function renderInterstateFlow() {
  return render(
    <MemoryRouter>
      <OrderCreateFlow
        token="token"
        onClose={() => undefined}
        initialRoute={{
          pickup: {
            address: '1 Pickup Street, Ibadan',
            city: 'Ibadan',
            state: 'Oyo',
            country: 'Nigeria',
          },
          delivery: {
            address: '2 Delivery Street, Lagos',
            city: 'Lagos',
            state: 'Lagos',
            country: 'Nigeria',
          },
          parcel: { category: 'Mail and small parcel' },
        }}
      />
    </MemoryRouter>,
  );
}

async function continueToItemInformation() {
  fireEvent.click(screen.getByLabelText(/I accept the Terms & Conditions/));
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

  fireEvent.change(screen.getByLabelText(/Sender Name/), {
    target: { value: 'Sender' },
  });
  fireEvent.change(screen.getByLabelText(/Phone Number/), {
    target: { value: '08030000001' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

  fireEvent.change(screen.getByLabelText(/Receiver Name/), {
    target: { value: 'Receiver' },
  });
  fireEvent.change(screen.getByLabelText(/Phone Number/), {
    target: { value: '08030000002' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
}

describe('OrderCreateFlow interstate service type', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.options.mockResolvedValue({
      categories: ['Mail and small parcel'],
      handlingModes: ['GENERAL'],
      lastMileVehicles: ['motorcycle'],
    });
    wallet.loyalty.mockResolvedValue({
      enabled: false,
      points: 0,
      discountNaira: 0,
      label: '',
    });
  });

  afterEach(() => cleanup());

  it('renders the four service types with Standard Package selected by default and no client-side prices', () => {
    renderInterstateFlow();

    const radios = screen.getAllByRole('radio');
    expect(radios).toHaveLength(4);
    expect(
      screen.getByRole('radio', { name: /Standard Package/ }),
    ).toHaveProperty('checked', true);
    expect(
      screen.getByText(
        'Within 2–4 days; recipient collects at a designated spot.',
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(
        'Within 12 working hours; recipient collects at a designated spot.',
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(
        "Within 2–4 days; delivered to the recipient's doorstep.",
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(
        "Within 12 working hours; delivered to the recipient's doorstep.",
      ),
    ).toBeTruthy();
    expect(screen.queryByText(/₦|NGN/)).toBeNull();
  });

  it('sends the selected type in the quote payload', async () => {
    api.quote.mockResolvedValue(quotedOrder('prime_package', 620000));
    renderInterstateFlow();

    fireEvent.click(screen.getByRole('radio', { name: /Prime Package/ }));
    await continueToItemInformation();
    expect(screen.getByRole('radio', { name: /Prime Package/ })).toHaveProperty(
      'checked',
      true,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

    expect((await screen.findAllByText('Summary')).length).toBeGreaterThan(0);
    expect(api.quote).toHaveBeenCalledTimes(1);
    expect(api.quote.mock.calls[0][1]).toMatchObject({
      deliveryType: 'interstate',
      interstateServiceType: 'prime_package',
    });
    expect(screen.getByText('NGN 6200.00')).toBeTruthy();
  });

  it('re-quotes when the service type changes after a quote', async () => {
    api.quote
      .mockResolvedValueOnce(quotedOrder('standard_package', 500000))
      .mockResolvedValueOnce(quotedOrder('prime_express', 750000));
    renderInterstateFlow();

    await continueToItemInformation();
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    expect(await screen.findByText('NGN 5000.00')).toBeTruthy();
    expect(api.quote.mock.calls[0][1]).toMatchObject({
      interstateServiceType: 'standard_package',
    });

    fireEvent.click(screen.getByRole('radio', { name: /Prime Express/ }));

    expect(await screen.findByText('NGN 7500.00')).toBeTruthy();
    expect(api.quote).toHaveBeenCalledTimes(2);
    expect(api.quote.mock.calls[1][1]).toMatchObject({
      deliveryType: 'interstate',
      interstateServiceType: 'prime_express',
    });
    expect(screen.queryByText('NGN 5000.00')).toBeNull();
    expect(screen.getByRole('button', { name: 'Submit' })).toHaveProperty(
      'disabled',
      false,
    );
  });

  it('surfaces the backend unoffered-type message inline and lets the user pick another type', async () => {
    const message =
      'Interstate service type "standard_express" is not configured for Ibadan to Lagos; available service types for this lane: prime_express, prime_package, standard_package';
    api.quote
      .mockRejectedValueOnce(
        new ApiError(422, 'DELIVERY_OPTION_UNAVAILABLE', message),
      )
      .mockResolvedValueOnce(quotedOrder('prime_package', 620000));
    renderInterstateFlow();

    fireEvent.click(screen.getByRole('radio', { name: /Standard Express/ }));
    await continueToItemInformation();
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

    expect(await screen.findByText(message)).toBeTruthy();
    // Still on item information with the selector available, selection not
    // silently switched.
    expect(
      screen.getByRole('radio', { name: /Standard Express/ }),
    ).toHaveProperty('checked', true);

    fireEvent.click(screen.getByRole('radio', { name: /Prime Package/ }));
    expect(screen.queryByText(message)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

    expect((await screen.findAllByText('Summary')).length).toBeGreaterThan(0);
    await waitFor(() => expect(api.quote).toHaveBeenCalledTimes(2));
    expect(api.quote.mock.calls[1][1]).toMatchObject({
      interstateServiceType: 'prime_package',
    });
  });

  it('keeps the summary unconfirmable at the old price when a re-quote is rejected', async () => {
    const message =
      'Interstate service type "standard_express" is not configured for Ibadan to Lagos; available service types for this lane: prime_express, prime_package, standard_package';
    api.quote
      .mockResolvedValueOnce(quotedOrder('standard_package', 500000))
      .mockRejectedValueOnce(
        new ApiError(422, 'DELIVERY_OPTION_UNAVAILABLE', message),
      )
      .mockResolvedValueOnce(quotedOrder('prime_express', 750000));
    renderInterstateFlow();

    await continueToItemInformation();
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    expect(await screen.findByText('NGN 5000.00')).toBeTruthy();

    fireEvent.click(screen.getByRole('radio', { name: /Standard Express/ }));

    expect(await screen.findByText(message)).toBeTruthy();
    expect(screen.queryByText('NGN 5000.00')).toBeNull();
    expect(screen.getByRole('button', { name: 'Submit' })).toHaveProperty(
      'disabled',
      true,
    );

    fireEvent.click(screen.getByRole('radio', { name: /Prime Express/ }));
    expect(await screen.findByText('NGN 7500.00')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Submit' })).toHaveProperty(
      'disabled',
      false,
    );
  });
});
