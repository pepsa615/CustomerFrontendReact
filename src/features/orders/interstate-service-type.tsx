import { useId } from 'react';
import { Radio } from '../../components/ui';
import type { InterstateServiceType } from './api';

export const INTERSTATE_SERVICE_OPTIONS: {
  value: InterstateServiceType;
  label: string;
  promise: string;
}[] = [
  {
    value: 'standard_package',
    label: 'Standard Package',
    promise: 'Within 2–4 days; recipient collects at a designated spot.',
  },
  {
    value: 'standard_express',
    label: 'Standard Express',
    promise:
      'Within 12 working hours; recipient collects at a designated spot.',
  },
  {
    value: 'prime_package',
    label: 'Prime Package',
    promise: "Within 2–4 days; delivered to the recipient's doorstep.",
  },
  {
    value: 'prime_express',
    label: 'Prime Express',
    promise: "Within 12 working hours; delivered to the recipient's doorstep.",
  },
];

export function InterstateServiceTypeSelector({
  value,
  onChange,
  error,
  disabled,
}: {
  value: InterstateServiceType;
  onChange: (value: InterstateServiceType) => void;
  /** Specific backend message, e.g. when this lane does not offer `value`. */
  error?: string;
  disabled?: boolean;
}) {
  const name = useId();
  const errorId = useId();
  return (
    <fieldset aria-describedby={error ? errorId : undefined}>
      <legend className="mb-3 text-lg font-semibold">
        Interstate service type
      </legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {INTERSTATE_SERVICE_OPTIONS.map((option) => {
          const selected = value === option.value;
          return (
            <label
              key={option.value}
              className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 text-sm transition focus-within:ring-4 focus-within:ring-primary/20 ${
                selected
                  ? 'border-primary bg-primary-soft'
                  : 'border-transparent bg-red-50 hover:border-primary/40 dark:bg-red-950/30'
              } ${disabled ? 'cursor-not-allowed opacity-60' : ''}`}
            >
              <Radio
                name={name}
                value={option.value}
                checked={selected}
                disabled={disabled}
                onChange={() => onChange(option.value)}
                className="mt-0.5 size-5 shrink-0 accent-primary"
              />
              <span className="grid gap-1">
                <span className="font-semibold">{option.label}</span>
                <span className="text-muted">{option.promise}</span>
              </span>
            </label>
          );
        })}
      </div>
      {error ? (
        <p id={errorId} role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
