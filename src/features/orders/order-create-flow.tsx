import { useEffect, useMemo, useState } from 'react';
import {
  Bike,
  BusFront,
  Camera,
  Car,
  MapPin,
  Package,
  Timer,
  Truck,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ApiError } from '../../api/client';
import { AddressSearch } from '../../components/shared/address-search';
import {
  Alert,
  Button,
  Card,
  Checkbox,
  FormField,
  Input,
  Select,
} from '../../components/ui';
import { walletApi } from '../wallet/api';
import {
  formatMoney,
  orderApi,
  type InterstateServiceType,
  type Order,
  type QuickQuoteInput,
  type QuoteInput,
} from './api';
import { InterstateServiceTypeSelector } from './interstate-service-type';
import { OrderFlowHeader } from './components/order-flow-header';

const fallbackOptions: {
  categories: string[];
  handlingModes: string[];
  lastMileVehicles: string[];
  vehiclesByCategory?: Record<string, string[]>;
} = {
  categories: [
    'Food and essentials',
    'Pharmaceutical item',
    'Mail and small parcel',
    'Laundry and clothing',
    'Electronics and gadgets',
    'Large item and others',
  ],
  handlingModes: [
    'GENERAL',
    'FRAGILE',
    'PERISHABLE',
    'HAZARDOUS',
    'SENSITIVE',
    'OVERSIZE',
  ],
  lastMileVehicles: [
    'motorcycle',
    'bicycle',
    'tricycle',
    'car',
    'van',
    'truck',
    'large_truck',
  ],
};
const titles = [
  'Delivery Request',
  'Pickup Details',
  'Delivery Details',
  'Item Information',
  'Summary',
  'Pay',
];
const blankPlace = { address: '', city: '', state: '', country: 'Nigeria' };

export function OrderCreateFlow({
  token,
  onClose,
  initialRoute,
}: {
  token: string;
  onClose: () => void;
  initialRoute?: Partial<QuickQuoteInput>;
}) {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [errorCode, setErrorCode] = useState('');
  const [order, setOrder] = useState<Order>();
  const [options, setOptions] = useState(fallbackOptions);
  const [selected, setSelected] = useState({
    pickup: Boolean(initialRoute?.pickup?.address),
    delivery: Boolean(initialRoute?.delivery?.address),
  });
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [terms, setTerms] = useState(false);
  const [returnOrder, setReturnOrder] = useState(false);
  const [photoName, setPhotoName] = useState('');
  const [pin, setPin] = useState('');
  const [useCredits, setUseCredits] = useState(false);
  const [credits, setCredits] = useState<{
    points: number;
    rate: number;
  } | null>(null);
  const [quotedSignature, setQuotedSignature] = useState('');
  const [interstateServiceType, setInterstateServiceType] =
    useState<InterstateServiceType>(
      initialRoute?.interstateServiceType ?? 'standard_package',
    );
  const [quotedInterstateServiceType, setQuotedInterstateServiceType] =
    useState<InterstateServiceType>();
  const [serviceTypeError, setServiceTypeError] = useState('');
  const [quick, setQuick] = useState<QuickQuoteInput>({
    mobilityMethod: initialRoute?.mobilityMethod ?? 'motorcycle',
    pickup: { ...blankPlace, ...initialRoute?.pickup },
    delivery: { ...blankPlace, ...initialRoute?.delivery },
    parcel: {
      category: initialRoute?.parcel?.category ?? 'Mail and small parcel',
    },
    returnOrder: false,
    termsAccepted: true,
  });
  const [details, setDetails] = useState<QuoteInput>({
    deliveryType: 'last_mile',
    mobilityMethod: 'motorcycle',
    pickup: {
      ...quick.pickup,
      country: quick.pickup.country ?? 'Nigeria',
      contact: { name: '', phone: '' },
    },
    delivery: {
      ...quick.delivery,
      country: quick.delivery.country ?? 'Nigeria',
      contact: { name: '', phone: '' },
    },
    parcel: {
      category: quick.parcel.category,
      description: '',
      weightKg: 1,
      dimensionsCm: { length: 2, width: 3, height: 2 },
      handling: 'GENERAL',
      insuranceConsent: false,
      declaredValue: 0,
    },
  });
  useEffect(() => {
    void orderApi
      .options(token)
      .then((nextOptions) => {
        setOptions(nextOptions);
        setQuick((current) => {
          const allowed =
            nextOptions.vehiclesByCategory?.[current.parcel.category];
          return allowed?.length &&
            !allowed.includes(current.mobilityMethod ?? '')
            ? { ...current, mobilityMethod: allowed[0] }
            : current;
        });
      })
      .catch(() => undefined);
  }, [token]);
  useEffect(() => {
    void walletApi
      .loyalty(token)
      .then((loyalty) => {
        if (loyalty.enabled && loyalty.points > 0) {
          setCredits({
            points: loyalty.points,
            rate: loyalty.pointsToNgnRate ?? 1,
          });
        } else {
          setCredits(null);
        }
      })
      .catch(() => setCredits(null));
  }, [token]);
  const interstate = useMemo(
    () =>
      Boolean(
        quick.pickup.city &&
        quick.delivery.city &&
        quick.pickup.city.trim().toLowerCase() !==
          quick.delivery.city.trim().toLowerCase(),
      ),
    [quick.pickup.city, quick.delivery.city],
  );
  const routeReady =
    selected.pickup &&
    selected.delivery &&
    quick.pickup.address &&
    quick.delivery.address &&
    quick.parcel.category &&
    terms &&
    (!date || time) &&
    (interstate || quick.mobilityMethod);
  const quoteSignature = JSON.stringify({
    quick,
    date,
    time,
    returnOrder,
    interstateServiceType: interstate ? interstateServiceType : undefined,
  });
  const quoteIsCurrent = Boolean(order && quotedSignature === quoteSignature);
  // A quoted interstate order is only confirmable at the service type it was
  // priced for; changing the selection makes the old amount stale.
  const interstateQuoteStale = Boolean(
    order &&
      details.deliveryType === 'interstate' &&
      quotedInterstateServiceType !== interstateServiceType,
  );
  const chooseAddress = (
    kind: 'pickup' | 'delivery',
    address: {
      placeId: string;
      formattedAddress: string;
      city: string;
      state: string;
      country: string;
    },
  ) => {
    setSelected((current) => ({ ...current, [kind]: true }));
    setQuick((current) => ({
      ...current,
      [kind]: {
        ...current[kind],
        placeId: address.placeId,
        address: address.formattedAddress,
        city: address.city,
        state: address.state,
        country: address.country,
      },
    }));
  };
  function chooseInterstateServiceType(next: InterstateServiceType) {
    setInterstateServiceType(next);
    setServiceTypeError('');
    setDetails((current) => ({ ...current, interstateServiceType: next }));
  }
  function handleQuoteError(cause: unknown, fallback: string) {
    // An unoffered lane/service combination is recoverable in place: show
    // the backend's specific message beside the selector and let the user
    // pick another type instead of dead-ending or silently switching.
    if (cause instanceof ApiError && cause.code === 'DELIVERY_OPTION_UNAVAILABLE') {
      setServiceTypeError(cause.message);
      setError('');
      return;
    }
    setServiceTypeError('');
    setError(cause instanceof Error ? cause.message : fallback);
  }
  async function quoteInterstate(serviceType: InterstateServiceType) {
    const quoted = await orderApi.quote(token, {
      ...details,
      deliveryType: 'interstate',
      mobilityMethod: undefined,
      interstateServiceType: serviceType,
      scheduledAt:
        date && time ? new Date(`${date}T${time}`).toISOString() : undefined,
      returnOrder,
      termsAccepted: true,
      packageImageAssetId: quick.packageImageAssetId,
    });
    setOrder(quoted);
    setQuotedInterstateServiceType(
      quoted.interstateServiceType ?? serviceType,
    );
    setDetails((current) => ({
      ...current,
      deliveryType: 'interstate',
      interstateServiceType: serviceType,
    }));
    return quoted;
  }
  async function requoteInterstate(next: InterstateServiceType) {
    chooseInterstateServiceType(next);
    if (next === quotedInterstateServiceType) return;
    setBusy(true);
    setError('');
    try {
      await quoteInterstate(next);
    } catch (cause) {
      handleQuoteError(cause, 'Could not get an updated quote');
    } finally {
      setBusy(false);
    }
  }
  async function getQuote() {
    setBusy(true);
    setError('');
    setServiceTypeError('');
    try {
      const payload: QuickQuoteInput = {
        ...quick,
        mobilityMethod: interstate ? undefined : quick.mobilityMethod,
        interstateServiceType: interstate ? interstateServiceType : undefined,
        returnOrder,
        termsAccepted: true,
        scheduledAt:
          date && time ? new Date(`${date}T${time}`).toISOString() : undefined,
      };
      if (interstate) {
        setDetails((current) => ({
          ...current,
          deliveryType: 'interstate',
          mobilityMethod: undefined,
          interstateServiceType,
          pickup: { ...current.pickup, ...payload.pickup },
          delivery: { ...current.delivery, ...payload.delivery },
          parcel: { ...current.parcel, category: payload.parcel.category },
        }));
        setStep(1);
        return;
      }
      const quoted = await orderApi.quickQuote(token, payload);
      setOrder(quoted);
      setQuotedSignature(quoteSignature);
      setDetails((current) => ({
        ...current,
        deliveryType: quoted.deliveryType,
        mobilityMethod: quoted.mobilityMethod,
        interstateServiceType: undefined,
        pickup: { ...current.pickup, ...payload.pickup },
        delivery: { ...current.delivery, ...payload.delivery },
        parcel: { ...current.parcel, category: payload.parcel.category },
      }));
    } catch (cause) {
      handleQuoteError(cause, 'Could not get a quote');
    } finally {
      setBusy(false);
    }
  }
  async function saveDetails() {
    setBusy(true);
    setError('');
    setServiceTypeError('');
    try {
      // No quote yet, or the service type changed since the quote: price a
      // fresh quote for the selected type rather than confirming the old one.
      if (
        details.deliveryType === 'interstate' &&
        (!order || quotedInterstateServiceType !== interstateServiceType)
      ) {
        await quoteInterstate(interstateServiceType);
        setStep(4);
        return;
      }
      if (!order) return;
      const parcel =
        details.deliveryType === 'last_mile'
          ? {
              category: details.parcel.category,
              description: details.parcel.description,
              handling: details.parcel.handling,
              insuranceConsent: details.parcel.insuranceConsent,
            }
          : details.parcel;
      const updated = await orderApi.updateDetails(token, order.id, {
        pickup: details.pickup,
        delivery: details.delivery,
        parcel,
        ...(details.deliveryType === 'interstate'
          ? { interstateServiceType }
          : {}),
        pickupLandmark: details.pickup.landmark,
        deliveryLandmark: details.delivery.landmark,
      });
      setOrder(updated);
      setStep(4);
    } catch (cause) {
      handleQuoteError(cause, 'Could not save item details');
    } finally {
      setBusy(false);
    }
  }
  async function pay() {
    if (!order) return;
    setBusy(true);
    setError('');
    setErrorCode('');
    try {
      const rate = Math.max(credits?.rate ?? 1, 0.0001);
      const creditsPoints =
        useCredits && credits
          ? Math.min(credits.points, Math.floor(Number(order.amount) / rate))
          : 0;
      const paid = await orderApi.pay(
        token,
        order.id,
        pin,
        crypto.randomUUID(),
        creditsPoints > 0 ? { creditsPoints } : undefined,
      );
      navigate(`/app/orders/${paid.id}`);
    } catch (cause) {
      setErrorCode(cause instanceof ApiError ? cause.code : '');
      setError(cause instanceof Error ? cause.message : 'Payment failed');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="mx-auto w-full max-w-[680px] pb-8">
      <OrderFlowHeader
        title={titles[step]}
        step={step}
        steps={titles.length}
        onBack={step ? () => setStep((value) => value - 1) : onClose}
      />
      {error ? <Alert tone="danger">{error}</Alert> : null}
      {errorCode === 'IDENTITY_VERIFICATION_REQUIRED' ? (
        <Button variant="secondary" onClick={() => navigate('/app/kyc')}>
          Verify identity to continue
        </Button>
      ) : null}
      {step === 0 ? (
        <Card className="grid gap-5 rounded-3xl border-0 p-0 shadow-none">
          <AddressField
            label="Pickup Location"
            kind="pickup"
            value={quick.pickup.address}
            onChange={(value) => {
              setSelected((s) => ({ ...s, pickup: false }));
              setQuick((q) => ({
                ...q,
                pickup: { ...q.pickup, address: value },
              }));
            }}
            onSelect={(address) => chooseAddress('pickup', address)}
          />
          <AddressField
            label="Delivery Location"
            kind="delivery"
            value={quick.delivery.address}
            onChange={(value) => {
              setSelected((s) => ({ ...s, delivery: false }));
              setQuick((q) => ({
                ...q,
                delivery: { ...q.delivery, address: value },
              }));
            }}
            onSelect={(address) => chooseAddress('delivery', address)}
          />
          <FormField label="Item Details" required>
            <Select
              value={quick.parcel.category}
              onChange={(e) => {
                const category = e.target.value;
                const allowed = options.vehiclesByCategory?.[category];
                setQuick({
                  ...quick,
                  parcel: { category },
                  mobilityMethod:
                    allowed?.length &&
                    !allowed.includes(quick.mobilityMethod ?? '')
                      ? allowed[0]
                      : quick.mobilityMethod,
                });
              }}
            >
              {options.categories.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </Select>
          </FormField>
          <label className="grid cursor-pointer place-items-center gap-2 rounded-2xl bg-red-50 px-4 py-8 text-center dark:bg-red-950/30">
            <span className="grid size-14 place-items-center rounded-full bg-red-100 text-primary dark:bg-red-900">
              <Camera />
            </span>
            <span>{photoName || 'Take a picture of the package'}</span>
            <input
              className="sr-only"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const photo = e.target.files?.[0];
                if (!photo) return;
                setBusy(true);
                void orderApi
                  .uploadMedia(token, photo)
                  .then(({ id }) => {
                    setPhotoName(photo.name);
                    setQuick((current) => ({
                      ...current,
                      packageImageAssetId: id,
                    }));
                  })
                  .catch((cause: unknown) =>
                    setError(
                      cause instanceof Error
                        ? cause.message
                        : 'Photo upload failed',
                    ),
                  )
                  .finally(() => setBusy(false));
              }}
            />
          </label>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Date">
              <Input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </FormField>
            <FormField label="Time">
              <Input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
              />
            </FormField>
          </div>
          {interstate ? (
            <>
              <Alert>
                Interstate delivery detected. Add the item information before
                receiving your quote.
              </Alert>
              <InterstateServiceTypeSelector
                value={interstateServiceType}
                onChange={chooseInterstateServiceType}
                error={serviceTypeError}
              />
            </>
          ) : selected.pickup && selected.delivery && quick.parcel.category ? (
            <VehiclePicker
              value={quick.mobilityMethod ?? ''}
              vehicles={
                options.vehiclesByCategory?.[quick.parcel.category] ??
                options.lastMileVehicles
              }
              onChange={(mobilityMethod) =>
                setQuick({ ...quick, mobilityMethod })
              }
            />
          ) : (
            <Alert>Select pickup, delivery, and item category to see vehicles.</Alert>
          )}
          <label className="grid gap-1">
            <span className="flex items-center gap-3 text-primary">
              <Checkbox
                checked={returnOrder}
                onChange={(e) => setReturnOrder(e.target.checked)}
              />{' '}
              Return order
            </span>
            <span className="pl-8 text-xs text-muted">
              Select this when the dispatcher must return to the pickup address
              after completing the delivery. BAS includes the return leg in the
              quote.
            </span>
          </label>
          <label className="flex items-start gap-3 text-sm text-blue-700 dark:text-blue-300">
            <Checkbox
              checked={terms}
              onChange={(e) => setTerms(e.target.checked)}
            />
            <span>
              I accept the Terms &amp; Conditions and confirm there are no
              prohibited items in the package.
            </span>
          </label>
          {quoteIsCurrent && order ? (
            <QuotePreview order={order} onNext={() => setStep(1)} />
          ) : (
            <Button
              className="h-14 text-lg"
              disabled={!routeReady}
              loading={busy}
              onClick={() => void getQuote()}
            >
              {interstate ? 'Continue' : 'Get quote'}
            </Button>
          )}
        </Card>
      ) : null}
      {step === 1 ? (
        <ContactScreen
          label="Pickup Details"
          nameLabel="Sender Name"
          place={details.pickup}
          otherPhone={details.delivery.contact.phone}
          onChange={(pickup) => setDetails({ ...details, pickup })}
          onBack={() => setStep(0)}
          onNext={() => setStep(2)}
        />
      ) : null}
      {step === 2 ? (
        <ContactScreen
          label="Delivery Details"
          nameLabel="Receiver Name"
          place={details.delivery}
          otherPhone={details.pickup.contact.phone}
          onChange={(delivery) => setDetails({ ...details, delivery })}
          onBack={() => setStep(1)}
          onNext={() => setStep(3)}
        />
      ) : null}
      {step === 3 ? (
        <Card className="grid gap-5 rounded-3xl">
          <FormField label="Name">
            <Input
              placeholder="Optional"
              value={details.parcel.description}
              onChange={(e) =>
                setDetails({
                  ...details,
                  parcel: { ...details.parcel, description: e.target.value },
                })
              }
            />
          </FormField>
          <FormField label="Weight (kg)" required>
            <Input
              inputMode="decimal"
              value={String(details.parcel.weightKg ?? '')}
              onChange={(e) =>
                setDetails({
                  ...details,
                  parcel: {
                    ...details.parcel,
                    weightKg: Number(e.target.value),
                  },
                })
              }
            />
          </FormField>
          {details.deliveryType === 'interstate' ? (
            <InterstateServiceTypeSelector
              value={interstateServiceType}
              onChange={chooseInterstateServiceType}
              error={serviceTypeError}
            />
          ) : null}
          {details.deliveryType === 'interstate' ? (
            <FormField label="Dimension (L × W × H)" required>
              <Input
                value={`${details.parcel.dimensionsCm?.length ?? ''} x ${details.parcel.dimensionsCm?.width ?? ''} x ${details.parcel.dimensionsCm?.height ?? ''}`}
                onChange={(e) => {
                  const [length, width, height] = e.target.value
                    .split(/x/i)
                    .map(Number);
                  if (length && width && height)
                    setDetails({
                      ...details,
                      parcel: {
                        ...details.parcel,
                        dimensionsCm: { length, width, height },
                      },
                    });
                }}
              />
            </FormField>
          ) : null}
          <FormField label="Handling" required>
            <Select
              value={details.parcel.handling}
              onChange={(e) =>
                setDetails({
                  ...details,
                  parcel: { ...details.parcel, handling: e.target.value },
                })
              }
            >
              {options.handlingModes.map((mode) => (
                <option key={mode}>{mode}</option>
              ))}
            </Select>
          </FormField>
          {details.deliveryType === 'interstate' ? (
            <FormField label="Declared value (NGN)">
              <Input
                inputMode="decimal"
                min={0}
                value={String(details.parcel.declaredValue ?? 0)}
                onChange={(e) =>
                  setDetails({
                    ...details,
                    parcel: {
                      ...details.parcel,
                      declaredValue: Math.max(0, Number(e.target.value)),
                    },
                  })
                }
              />
            </FormField>
          ) : null}
          <label className="flex items-start gap-3">
            <Checkbox
              checked={details.parcel.insuranceConsent}
              onChange={(e) =>
                setDetails({
                  ...details,
                  parcel: {
                    ...details.parcel,
                    insuranceConsent: e.target.checked,
                  },
                })
              }
            />{' '}
            I consent to third-party insurance for this order and accept that
            extra charges may apply.
          </label>
          <ActionRow
            back={() => setStep(2)}
            next={() => void saveDetails()}
            loading={busy}
          />
        </Card>
      ) : null}
      {step === 4 && order ? (
        <Summary
          order={order}
          details={details}
          interstateServiceType={interstateServiceType}
          onInterstateServiceTypeChange={(next) =>
            void requoteInterstate(next)
          }
          serviceTypeError={serviceTypeError}
          quoteStale={interstateQuoteStale}
          busy={busy}
          onBack={() => setStep(3)}
          onSubmit={() =>
            order.orderKind === 'LARGE_COURIER'
              ? navigate('/app/orders')
              : setStep(5)
          }
        />
      ) : null}
      {step === 5 && order ? (
        <Card className="grid gap-5 rounded-3xl text-center">
          <p className="text-sm text-muted">Delivery Fee</p>
          <p className="text-4xl font-bold text-primary">
            {formatMoney({
              currency: order.amount.currency,
              minorUnits: Math.max(
                0,
                order.amount.minorUnits -
                  (useCredits && credits
                    ? Math.min(
                        credits.points,
                        Math.floor(order.amount.minorUnits / Math.max(credits.rate, 0.0001)),
                      ) * credits.rate
                    : 0),
              ),
            })}
          </p>
          {credits && credits.points > 0 ? (
            <label className="flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left text-sm">
              <span>
                Use Pepsa Credits ({credits.points} pts · not withdrawable)
              </span>
              <Checkbox
                checked={useCredits}
                onChange={(e) => setUseCredits(e.target.checked)}
              />
            </label>
          ) : null}
          <FormField label="Transaction PIN" required>
            <Input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pin}
              onChange={(e) =>
                setPin(e.target.value.replace(/\D/g, '').slice(0, 4))
              }
            />
          </FormField>
          <Button
            className="h-14"
            disabled={pin.length !== 4}
            loading={busy}
            onClick={() => void pay()}
          >
            Pay
          </Button>
        </Card>
      ) : null}
    </div>
  );
}
function AddressField({
  label,
  value,
  onChange,
  onSelect,
}: {
  label: string;
  kind: 'pickup' | 'delivery';
  value: string;
  onChange: (value: string) => void;
  onSelect: (address: {
    placeId: string;
    formattedAddress: string;
    city: string;
    state: string;
    country: string;
  }) => void;
}) {
  return (
    <FormField label={label} required>
      <AddressSearch
        value={value}
        onChange={onChange}
        onSelect={onSelect}
        placeholder="Search Google address"
      />
    </FormField>
  );
}
function VehiclePicker({
  value,
  vehicles,
  onChange,
}: {
  value: string;
  vehicles: string[];
  onChange: (value: string) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-3 text-lg font-semibold">Vehicle Type</legend>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {vehicles.map((vehicle) => {
          const Icon =
            vehicle === 'motorcycle' || vehicle === 'bicycle'
              ? Bike
              : vehicle === 'tricycle'
                ? BusFront
                : vehicle === 'car'
                  ? Car
                  : Truck;
          return (
            <button
              type="button"
              key={vehicle}
              aria-pressed={value === vehicle}
              onClick={() => onChange(vehicle)}
              className={`grid min-h-28 place-items-center rounded-xl border text-sm capitalize ${value === vehicle ? 'border-primary bg-primary text-white' : 'border-transparent bg-red-50 text-primary dark:bg-red-950/30'}`}
            >
              <Icon aria-hidden />
              <span>{vehicle.replaceAll('_', ' ')}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
function QuotePreview({ order, onNext }: { order: Order; onNext: () => void }) {
  return (
    <section
      className="grid gap-4 rounded-2xl border border-primary/20 bg-primary-soft p-5"
      aria-live="polite"
    >
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted">Estimated delivery fee</p>
          <p className="mt-1 text-3xl font-bold text-primary">
            {formatMoney(order.amount)}
          </p>
        </div>
        <p className="text-right text-sm font-semibold capitalize">
          {order.deliveryType === 'last_mile'
            ? 'Last-mile delivery'
            : 'Interstate delivery'}
          {order.mobilityMethod ? (
            <>
              <br />
              {order.mobilityMethod.replaceAll('_', ' ')}
            </>
          ) : null}
        </p>
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
        <span>{order.distanceKm ?? '—'} km</span>
        <span>
          {order.durationSeconds
            ? `${Math.ceil(order.durationSeconds / 60)} mins`
            : 'ETA unavailable'}
        </span>
        {order.quoteExpiresAt ? (
          <span>
            Valid until{' '}
            {new Date(order.quoteExpiresAt).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </span>
        ) : null}
      </div>
      <p className="text-xs text-muted">
        Review this estimate before continuing. Changing any delivery detail
        will require a new quote.
      </p>
      <Button className="h-14 text-lg" onClick={onNext}>
        Next: Pickup details
      </Button>
    </section>
  );
}
function ContactScreen({
  label,
  nameLabel,
  place,
  otherPhone,
  onChange,
  onBack,
  onNext,
}: {
  label: string;
  nameLabel: string;
  place: QuoteInput['pickup'];
  otherPhone: string;
  onChange: (place: QuoteInput['pickup']) => void;
  onBack: () => void;
  onNext: () => void;
}) {
  const normalizePhone = (value: string) => value.replace(/\D/g, '').replace(/^234/, '0');
  const samePhone = Boolean(
    place.contact.phone.trim() &&
      otherPhone.trim() &&
      normalizePhone(place.contact.phone) === normalizePhone(otherPhone),
  );
  const ready = place.contact.name.trim() && place.contact.phone.trim() && !samePhone;
  return (
    <Card className="grid gap-5 rounded-3xl">
      <h2 className="text-xl font-bold">{label}</h2>
      <FormField label="Full Address">
        <Input
          value={place.address}
          onChange={(e) => onChange({ ...place, address: e.target.value })}
        />
      </FormField>
      {samePhone ? (
        <Alert tone="danger">
          Pickup and delivery phone numbers must be different.
        </Alert>
      ) : null}
      <FormField label={nameLabel} required>
        <Input
          value={place.contact.name}
          onChange={(e) =>
            onChange({
              ...place,
              contact: { ...place.contact, name: e.target.value },
            })
          }
        />
      </FormField>
      <FormField label="Phone Number" required>
        <Input
          inputMode="tel"
          value={place.contact.phone}
          onChange={(e) =>
            onChange({
              ...place,
              contact: { ...place.contact, phone: e.target.value },
            })
          }
        />
      </FormField>
      <FormField label="Landmark/Bus stop">
        <Input
          value={place.landmark ?? ''}
          onChange={(e) => onChange({ ...place, landmark: e.target.value })}
        />
      </FormField>
      <ActionRow back={onBack} next={onNext} disabled={!ready} />
    </Card>
  );
}
function ActionRow({
  back,
  next,
  disabled,
  loading,
}: {
  back: () => void;
  next: () => void;
  disabled?: boolean;
  loading?: boolean;
}) {
  return (
    <div className="grid grid-cols-2 gap-4 pt-3">
      <Button variant="secondary" className="h-14" onClick={back}>
        Back
      </Button>
      <Button
        className="h-14"
        disabled={disabled}
        loading={loading}
        onClick={next}
      >
        Submit
      </Button>
    </div>
  );
}
function Summary({
  order,
  details,
  interstateServiceType,
  onInterstateServiceTypeChange,
  serviceTypeError,
  quoteStale,
  busy,
  onBack,
  onSubmit,
}: {
  order: Order;
  details: QuoteInput;
  interstateServiceType: InterstateServiceType;
  onInterstateServiceTypeChange: (value: InterstateServiceType) => void;
  serviceTypeError: string;
  quoteStale: boolean;
  busy: boolean;
  onBack: () => void;
  onSubmit: () => void;
}) {
  const large = order.orderKind === 'LARGE_COURIER';
  return (
    <Card className="grid gap-5 rounded-3xl">
      <h2 className="text-2xl font-bold">Summary</h2>
      <div className="border-l-2 border-primary pl-5">
        <b>Pickup Address</b>
        <p>{details.pickup.address}</p>
        <p className="text-sm text-muted">{details.pickup.landmark}</p>
      </div>
      <div className="border-l-2 border-success pl-5">
        <b>Delivery Address</b>
        <p>{details.delivery.address}</p>
        <p className="text-sm text-muted">{details.delivery.landmark}</p>
      </div>
      <div className="grid grid-cols-2 gap-3 text-sm">
        <span>
          <Package className="mr-2 inline" size={17} />
          {order.deliveryType === 'last_mile'
            ? 'Last-mile Delivery'
            : 'Interstate Delivery'}
        </span>
        {order.mobilityMethod ? (
          <span>
            <Truck className="mr-2 inline" size={17} />
            {order.mobilityMethod}
          </span>
        ) : null}
        <span>
          <MapPin className="mr-2 inline" size={17} />
          {order.distanceKm ?? '—'} km
        </span>
        <span>
          <Timer className="mr-2 inline" size={17} />
          {order.durationSeconds
            ? `${Math.ceil(order.durationSeconds / 60)} mins`
            : '—'}
        </span>
        <span>{details.parcel.category}</span>
      </div>
      <div>
        <b>Sender Details</b>
        <p>
          {details.pickup.contact.name} · {details.pickup.contact.phone}
        </p>
      </div>
      <div>
        <b>Receiver Details</b>
        <p>
          {details.delivery.contact.name} · {details.delivery.contact.phone}
        </p>
      </div>
      {details.deliveryType === 'interstate' ? (
        <InterstateServiceTypeSelector
          value={interstateServiceType}
          onChange={onInterstateServiceTypeChange}
          error={serviceTypeError}
          disabled={busy}
        />
      ) : null}
      {quoteStale ? (
        <Alert>
          {busy
            ? 'Service type changed. Getting an updated quote…'
            : 'Choose an available service type to get an updated quote before continuing. The previous amount no longer applies.'}
        </Alert>
      ) : null}
      {large ? (
        <Alert>
          This parcel is above 100 kg. It has been saved as a Large Courier
          draft for manual PEPSA follow-up; no payment or dispatch will occur
          now.
        </Alert>
      ) : (
        <div className="flex justify-between text-lg">
          <b>Delivery Fee</b>
          <b className="text-primary">
            {quoteStale ? '—' : formatMoney(order.amount)}
          </b>
        </div>
      )}
      <ActionRow
        back={onBack}
        next={onSubmit}
        disabled={quoteStale || busy}
        loading={busy}
      />
    </Card>
  );
}
