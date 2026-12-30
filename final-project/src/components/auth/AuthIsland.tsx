import { lazy, Suspense, useEffect, useState } from 'react';
import { toast } from '../stratalui/ui/toast';
import Button from '../stratalui/ui/button';
import { closeSidebarDrawer } from '../../lib/sidebar';

type Variant = 'sidebar' | 'topbar';
type Mode = 'idle' | 'signin' | 'signup' | 'clerk';

const publishableKey = (import.meta.env as Record<string, string | undefined>)
  .PUBLIC_CLERK_PUBLISHABLE_KEY;

const HINT_KEY = 'tw-auth-hint';

// Clerk stays lazy: it loads only after an auth click, or immediately when a previous
// session left a hint behind (our flag, or Clerk's own session cookie).
function hasAuthHint(): boolean {
  try {
    if (localStorage.getItem(HINT_KEY)) return true;
    return /(^|;\s*)__(session|clerk_db_jwt)=/.test(document.cookie);
  } catch {
    return false;
  }
}

const ClerkPanel = lazy(() => import('./ClerkPanel'));

function Unconfigured({ variant }: { variant: Variant }) {
  const explain = () =>
    toast(
      'sign in is not configured',
      'set PUBLIC_CLERK_PUBLISHABLE_KEY to enable Clerk sign-in. progress stays on this device.',
    );

  if (variant === 'topbar') {
    return (
      <span className="account-topbar" title="auth is not configured">
        <span className="auth-guest">guest</span>
        <Button variant="primary" onClick={explain}>
          Sign in
        </Button>
      </span>
    );
  }

  return (
    <div className="account-card">
      <div className="account-guest">
        <span className="account-avatar-wrap">
          <span className="account-avatar" aria-hidden="true">G</span>
        </span>
        <span className="account-guest-note">Guest, progress saved on this device</span>
      </div>
      <Button variant="primary" block onClick={explain}>
        Sign in
      </Button>
    </div>
  );
}

export default function AuthIsland({ variant = 'topbar' }: { variant?: Variant }) {
  const [mode, setMode] = useState<Mode>('idle');

  // Run after hydration so server and client markup agree.
  useEffect(() => {
    if (hasAuthHint()) setMode('clerk');
  }, []);

  if (!publishableKey) return <Unconfigured variant={variant} />;

  if (mode === 'idle') {
    if (variant === 'topbar') {
      return (
        <span className="account-topbar">
          <span className="auth-guest">guest</span>
          <Button variant="primary" onClick={() => setMode('signin')}>
            Sign in
          </Button>
        </span>
      );
    }
    return (
      <div className="account-slot">
        <div className="account-card">
          <div className="account-guest">
            <span className="account-avatar-wrap">
              <span className="account-avatar" aria-hidden="true">G</span>
            </span>
            <span className="account-guest-note">Guest, progress saved on this device</span>
          </div>
          <div className="account-actions">
            <Button
              variant="primary"
              onClick={() => {
                closeSidebarDrawer();
                setMode('signin');
              }}
            >
              Sign in
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                closeSidebarDrawer();
                setMode('signup');
              }}
            >
              Create account
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <Suspense
      fallback={
        variant === 'sidebar' ? (
          <div className="account-slot">
            <div className="account-loading">loading account...</div>
          </div>
        ) : (
          <span className="account-skeleton" aria-hidden="true" />
        )
      }
    >
      <ClerkPanel
        variant={variant}
        autoOpen={mode === 'signin' ? 'signin' : mode === 'signup' ? 'signup' : undefined}
      />
    </Suspense>
  );
}