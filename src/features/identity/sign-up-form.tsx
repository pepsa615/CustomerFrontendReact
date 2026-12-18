import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Alert,
  Button,
  Checkbox,
  DateInput,
  FormField,
  Input,
  PasswordInput,
  Select,
} from '../../components/ui';
import { apiRequest } from '../../api/client';
import { settingsApi } from '../settings/api';
import { AuthStepLayout } from './auth-step-layout';
import { normalizeNgPhone, PhoneField } from './phone-field';

const maximumBirthDate = (() => {
  const value = new Date();
  value.setFullYear(value.getFullYear() - 18);
  return value.toISOString().slice(0, 10);
})();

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

export function SignUpForm({
  initialReferralCode = '',
  invited = false,
}: {
  initialReferralCode?: string;
  /** True when opened from a /invite/:code link. */
  invited?: boolean;
}) {
  const navigate = useNavigate();
  const [phoneLocal, setPhoneLocal] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [referralCode, setReferralCode] = useState(initialReferralCode);
  const [codeHint, setCodeHint] = useState('');
  const [codeError, setCodeError] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const code = referralCode.trim();
    if (!code) {
      setCodeHint('');
      setCodeError('');
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void settingsApi
        .validateCode(code)
        .then((result) => {
          if (cancelled) return;
          if (!result.valid) {
            setCodeHint('');
            setCodeError(codeIssueMessage('reason' in result ? result.reason : undefined));
          } else {
            setCodeError('');
            setCodeHint(
              result.type === 'company'
                ? `Promo code applied · ${result.bonusAmount} Pepsa Credits on verify`
                : 'Referral code looks good',
            );
          }
        })
        .catch(() => {
          if (!cancelled) {
            setCodeHint('');
            setCodeError('Could not check this code right now.');
          }
        });
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [referralCode]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    const code = referralCode.trim();
    if (code && codeError) {
      setError(codeError);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const result = await apiRequest<{ registrationToken: string }>(
        '/auth/register',
        {
          method: 'POST',
          body: JSON.stringify({
            firstName: data.get('firstName'),
            lastName: data.get('lastName'),
            phone: normalizeNgPhone(phoneLocal),
            email: data.get('email'),
            dob: data.get('dob'),
            gender: data.get('gender'),
            referralCode: code || undefined,
            password,
            termsAccepted: data.get('termsAccepted') === 'on',
            privacyAccepted: data.get('privacyAccepted') === 'on',
            indemnityAccepted: data.get('indemnityAccepted') === 'on',
          }),
        },
      );
      sessionStorage.setItem(
        'pepsa.registration-token',
        result.registrationToken,
      );
      navigate('/auth/verify-email');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthStepLayout
      title={invited ? "You've been invited to Pepsa" : 'Create your account'}
      description={
        invited
          ? 'Create your account to get started.'
          : 'Create an account to get started.'
      }
    >
      <form className="grid gap-4" onSubmit={submit}>
        {error ? <Alert tone="danger">{error}</Alert> : null}
        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          <FormField label="First name" required>
            <Input
              name="firstName"
              placeholder="john"
              autoComplete="given-name"
              required
              minLength={2}
            />
          </FormField>
          <FormField label="Last name" required>
            <Input
              name="lastName"
              placeholder="doe"
              autoComplete="family-name"
              required
              minLength={2}
            />
          </FormField>
        </div>
        <FormField label="Phone number" required>
          <PhoneField value={phoneLocal} onChange={setPhoneLocal} required />
        </FormField>
        <FormField label="Email" required>
          <Input
            name="email"
            type="email"
            placeholder="eg; johndoe@gmail.com"
            autoComplete="email"
            required
          />
        </FormField>
        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          <FormField label="Gender" required>
            <Select name="gender" required defaultValue="">
              <option value="" disabled>
                Select
              </option>
              <option value="FEMALE">Female</option>
              <option value="MALE">Male</option>
            </Select>
          </FormField>
          <FormField label="Date of birth" required>
            <DateInput
              name="dob"
              placeholder="mm/dd/yy"
              max={maximumBirthDate}
              required
            />
          </FormField>
        </div>
        <FormField
          label="Referral code (optional)"
          error={codeError || undefined}
          hint={
            codeError
              ? undefined
              : codeHint || (invited ? 'Added from your invite link' : undefined)
          }
        >
          <Input
            name="referral"
            placeholder="eg; john1236"
            value={referralCode}
            onChange={(event) => setReferralCode(event.target.value)}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
          />
        </FormField>
        <FormField label="Password" required>
          <PasswordInput
            autoComplete="new-password"
            minLength={8}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </FormField>
        <FormField label="Confirm Password" required>
          <PasswordInput
            autoComplete="new-password"
            minLength={8}
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            required
          />
        </FormField>
        <fieldset className="grid gap-3 rounded-2xl border p-4">
          <legend className="px-1 text-sm font-semibold">
            Required agreements
          </legend>
          <label className="flex items-start gap-3 text-sm">
            <Checkbox name="termsAccepted" required />
            <span>
              I accept the{' '}
              <Link
                className="font-semibold text-primary underline"
                to="/terms"
                target="_blank"
              >
                Terms and Conditions
              </Link>
              .
            </span>
          </label>
          <label className="flex items-start gap-3 text-sm">
            <Checkbox name="privacyAccepted" required />
            <span>
              I accept the{' '}
              <Link
                className="font-semibold text-primary underline"
                to="/privacy"
                target="_blank"
              >
                Privacy Policy
              </Link>
              .
            </span>
          </label>
          <label className="flex items-start gap-3 text-sm">
            <Checkbox name="indemnityAccepted" required />
            <span>
              I accept the{' '}
              <Link
                className="font-semibold text-primary underline"
                to="/indemnity"
                target="_blank"
              >
                Indemnity Agreement
              </Link>
              .
            </span>
          </label>
        </fieldset>
        <Button
          type="submit"
          loading={loading}
          className="min-h-14 rounded-2xl text-base"
        >
          Sign up
        </Button>
        <p className="text-center text-sm text-foreground">
          Already have an account?{' '}
          <Link className="font-semibold text-primary" to="/auth/login">
            Login
          </Link>
        </p>
      </form>
    </AuthStepLayout>
  );
}
