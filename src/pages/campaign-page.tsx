import { SignUpForm } from '../features/identity/sign-up-form';

const CAMPAIGN_CODE = 'Pepsa40350395';

export function Component() {
  return <SignUpForm key={CAMPAIGN_CODE} initialReferralCode={CAMPAIGN_CODE} invited />;
}
