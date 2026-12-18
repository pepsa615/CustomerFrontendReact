import { useSearchParams } from 'react-router-dom';
import { SignUpForm } from '../features/identity/sign-up-form';

export function Component() {
  const [params] = useSearchParams();
  const referral = (params.get('referral') ?? '').trim();
  return <SignUpForm key={referral} initialReferralCode={referral} />;
}
