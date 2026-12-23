import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Button,
  FormField,
  Input,
  OtpInput,
  PasswordInput,
} from '../components/ui';
import { Page } from '../components/shared/page';
import { apiRequest } from '../api/client';
import { useAuth, type IdentityUser } from '../contexts/auth-context';
import { syncTransactionReadiness } from '../features/identity/use-transaction-readiness';

export function Component() {
  const { session, setSession } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [step, setStep] = useState<'phone' | 'otp' | 'pin'>(
    session?.user.phoneVerified ? 'pin' : 'phone',
  );
  const [phone, setPhone] = useState(session?.user.phone ?? '');
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const token = session?.accessToken ?? '';
  const headers = { authorization: `Bearer ${token}` };

  async function next(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage('');
    setSubmitting(true);
    try {
      if (step === 'phone') {
        await apiRequest('/account/phone', {
          method: 'POST',
          headers,
          body: JSON.stringify({ phone }),
        });
        setStep('otp');
      } else if (step === 'otp') {
        const data = await apiRequest<{ user?: IdentityUser }>(
          '/account/phone/verify-otp',
          {
            method: 'POST',
            headers,
            body: JSON.stringify({ code }),
          },
        );
        if (session) {
          setSession({
            ...session,
            user: data.user ?? {
              ...session.user,
              phone,
              phoneVerified: true,
            },
          });
        }
        // Refresh cached readiness before moving on so the wallet gate
        // cannot bounce back on a stale phoneVerified:false.
        await syncTransactionReadiness(queryClient, token, {
          phoneVerified: true,
        });
        setStep('pin');
      } else {
        const form = new FormData(event.currentTarget);
        const data = await apiRequest<{ user?: IdentityUser }>(
          '/account/transaction-pin',
          {
            method: 'POST',
            headers,
            body: JSON.stringify({
              pin: form.get('pin'),
              confirmPin: form.get('confirmPin'),
            }),
          },
        );
        if (session && data.user) {
          setSession({ ...session, user: data.user });
        }
        // Patch + refetch readiness and await it before navigating, so the
        // wallet gate never sees the cached pinSet:false and bounces back.
        await syncTransactionReadiness(queryClient, token, {
          phoneVerified: true,
          pinSet: true,
        });
        setMessage('Transaction setup complete.');
        window.setTimeout(() => navigate('/app/wallet'), 700);
      }
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'Could not continue');
    } finally {
      setSubmitting(false);
    }
  }
  return (
    <Page
      title="Transaction security"
      description="Verify your phone and create a four-digit PIN before making payments or transfers."
    >
      <form
        className="grid w-full max-w-lg gap-5 rounded-2xl border bg-surface p-5 sm:rounded-3xl sm:p-6"
        onSubmit={next}
      >
        {message ? (
          <Alert tone={message.includes('complete') ? 'success' : 'danger'}>
            {message}
          </Alert>
        ) : null}
        {step === 'phone' ? (
          <FormField label="Phone number">
            <Input
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
            />
          </FormField>
        ) : null}
        {step === 'otp' ? <OtpInput value={code} onChange={setCode} /> : null}
        {step === 'pin' ? (
          <>
            <FormField label="Four-digit PIN">
              <PasswordInput
                name="pin"
                inputMode="numeric"
                pattern="[0-9]{4}"
                maxLength={4}
              />
            </FormField>
            <FormField label="Confirm PIN">
              <PasswordInput
                name="confirmPin"
                inputMode="numeric"
                pattern="[0-9]{4}"
                maxLength={4}
              />
            </FormField>
          </>
        ) : null}
        <Button type="submit" loading={submitting}>
          Continue
        </Button>
      </form>
    </Page>
  );
}
