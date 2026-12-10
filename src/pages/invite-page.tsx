import { useParams } from 'react-router-dom';
import { SignUpForm } from '../features/identity/sign-up-form';

/** /invite/:code — dedicated invite landing page with the code in the path. */
export function Component() {
  const { code = '' } = useParams();
  return <SignUpForm key={code} initialReferralCode={code} invited />;
}
