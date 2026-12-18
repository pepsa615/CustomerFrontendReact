export const referralLinks = {
  /** Link 1: opens the normal sign-up page with ?referral=CODE pre-filled. */
  signUp: (code: string) =>
    `${window.location.origin}/auth/sign-up?referral=${encodeURIComponent(code)}`,
  /** Link 2: dedicated invite page with the code in the URL path. */
  invite: (code: string) =>
    `${window.location.origin}/auth/invite/${encodeURIComponent(code)}`,
};

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fallback for non-secure contexts / older browsers.
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    try {
      return document.execCommand('copy');
    } finally {
      document.body.removeChild(el);
    }
  }
}
