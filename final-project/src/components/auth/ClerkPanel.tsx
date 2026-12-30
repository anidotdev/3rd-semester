import { useEffect, useRef } from 'react';
import {
  ClerkLoading,
  ClerkProvider,
  Show,
  SignInButton,
  SignUpButton,
  UserButton,
  useAuth,
  useClerk,
  useUser,
} from '@clerk/react';
import { setProgressScope } from '../../lib/progress';
import { closeSidebarDrawer } from '../../lib/sidebar';
import { toggleTheme } from '../../lib/theme';
import Button from '../stratalui/ui/button';
import Icon from '../stratalui/ui/icon';
import '../stratalui/ui/menu/menu.css';

type Variant = 'sidebar' | 'topbar';

const publishableKey = (import.meta.env as Record<string, string | undefined>)
  .PUBLIC_CLERK_PUBLISHABLE_KEY as string;

const HINT_KEY = 'tw-auth-hint';

// Clerk's modal defaults to a fixed top margin; auto margins center tall cards in the viewport
// while still letting the backdrop scroll when the card is taller than the screen.
const modalAppearance = {
  elements: {
    modalContent: { margin: 'auto 0' },
  },
};

function ProgressBridge() {
  const { isLoaded, userId } = useAuth();
  useEffect(() => {
    if (!isLoaded) return;
    try {
      if (userId) localStorage.setItem(HINT_KEY, '1');
      else localStorage.removeItem(HINT_KEY);
    } catch {
      /* storage can be unavailable */
    }
    void setProgressScope(userId ?? null);
  }, [isLoaded, userId]);
  return null;
}

// After a lazy load triggered by a Sign in / Create account click, open the matching modal.
function AutoOpen({ action }: { action?: 'signin' | 'signup' }) {
  const { isLoaded, userId } = useAuth();
  const clerk = useClerk();
  useEffect(() => {
    if (!action || !isLoaded || userId) return;
    if (action === 'signin') void clerk.openSignIn({ appearance: modalAppearance });
    else void clerk.openSignUp({ appearance: modalAppearance });
  }, [action, isLoaded, userId, clerk]);
  return null;
}

function SidebarSignedOut() {
  return (
    <div className="account-card">
      <div className="account-guest">
        <span className="account-avatar-wrap">
          <span className="account-avatar" aria-hidden="true">G</span>
        </span>
        <span className="account-guest-note">Guest, progress saved on this device</span>
      </div>
      <div className="account-actions">
        <SignInButton mode="modal" appearance={modalAppearance}>
          <Button variant="primary" onClick={closeSidebarDrawer}>Sign in</Button>
        </SignInButton>
        <SignUpButton mode="modal" appearance={modalAppearance}>
          <Button variant="secondary" size="sm" onClick={closeSidebarDrawer}>
            Create account
          </Button>
        </SignUpButton>
      </div>
    </div>
  );
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return parts.length === 1
    ? parts[0].slice(0, 2).toUpperCase()
    : `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function AccountMenu() {
  const { openUserProfile, signOut } = useClerk();
  const menuRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const close = (event: Event) => {
      const menu = menuRef.current;
      if (!menu?.open) return;
      if (event instanceof KeyboardEvent) {
        if (event.key === 'Escape') menu.open = false;
        return;
      }
      if (event instanceof MouseEvent && !menu.contains(event.target as Node)) menu.open = false;
    };
    document.addEventListener('click', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('click', close);
      document.removeEventListener('keydown', close);
    };
  }, []);

  const dismiss = () => {
    if (menuRef.current) menuRef.current.open = false;
  };

  return (
    <details className="account-menu" ref={menuRef}>
      <summary className="account-kebab" aria-label="Account menu" title="Account menu">
        <Icon name="more" size={16} />
      </summary>
      <div className="menu account-menu-list">
        <button
          type="button"
          className="menu-item"
          onClick={() => {
            dismiss();
            closeSidebarDrawer();
            void openUserProfile({ appearance: modalAppearance });
          }}
        >
          <Icon name="user" size={16} />
          <span>Manage account</span>
        </button>
        <button
          type="button"
          className="menu-item"
          onClick={() => void signOut({ redirectUrl: '/' })}
        >
          <Icon name="logout" size={16} />
          <span>Sign out</span>
        </button>
        <button
          type="button"
          className="menu-item"
          onClick={() => {
            dismiss();
            toggleTheme();
          }}
        >
          <Icon name="spark" size={16} />
          <span>Theme</span>
        </button>
      </div>
    </details>
  );
}

function SidebarSignedIn() {
  const { user } = useUser();
  const email = user?.primaryEmailAddress?.emailAddress ?? '';
  const name = user?.fullName || user?.username || email || 'account';
  const sub = email && email !== name ? email : 'signed in';

  return (
    <div className="account-card">
      <div className="account-identity">
        <span className="account-avatar-wrap">
          {user?.imageUrl ? (
            <img className="account-avatar account-avatar-img" src={user.imageUrl} alt="" />
          ) : (
            <span className="account-avatar" aria-hidden="true">{initialsOf(name)}</span>
          )}
        </span>
        <span className="account-meta">
          <span className="account-name" title={name}>{name}</span>
          <span className="account-sub" title={sub}>{sub}</span>
        </span>
        <AccountMenu />
      </div>
    </div>
  );
}

function TopbarSignedOut() {
  return (
    <span className="account-topbar">
      <SignInButton mode="modal" appearance={modalAppearance}>
        <Button variant="primary">Sign in</Button>
      </SignInButton>
    </span>
  );
}

function TopbarSignedIn() {
  return (
    <span className="account-topbar">
      <UserButton
        appearance={{ elements: { avatarBox: { width: '40px', height: '40px' } } }}
        userProfileProps={{ appearance: modalAppearance }}
      />
    </span>
  );
}

export default function ClerkPanel({ variant, autoOpen }: { variant: Variant; autoOpen?: 'signin' | 'signup' }) {
  return (
    <ClerkProvider publishableKey={publishableKey} afterSignOutUrl="/" appearance={modalAppearance}>
      <ProgressBridge />
      <AutoOpen action={autoOpen} />
      {variant === 'sidebar' ? (
        <div className="account-slot">
          <Show when="signed-out">
            <SidebarSignedOut />
          </Show>
          <Show when="signed-in">
            <SidebarSignedIn />
          </Show>
          <ClerkLoading>
            <div className="account-loading">loading account...</div>
          </ClerkLoading>
        </div>
      ) : (
        <>
          <Show when="signed-out">
            <TopbarSignedOut />
          </Show>
          <Show when="signed-in">
            <TopbarSignedIn />
          </Show>
          <ClerkLoading>
            <span className="account-skeleton" aria-hidden="true" />
          </ClerkLoading>
        </>
      )}
    </ClerkProvider>
  );
}