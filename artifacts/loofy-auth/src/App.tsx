import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import {
  ClerkLoaded,
  ClerkLoading,
  ClerkProvider,
  Show,
  SignIn,
  useAuth,
  useClerk,
  useUser,
} from '@clerk/react';
import { publishableKeyFromHost } from '@clerk/react/internal';
import { shadcn } from '@clerk/themes';
import { Link, Route, Switch, Redirect, useLocation, Router as WouterRouter } from 'wouter';
import {
  CircleDot,
  CircleHelp,
  ChevronDown,
  Coins,
  CreditCard,
  Crown,
  Dice5,
  Dices,
  FileText,
  Gift,
  Grid2X2,
  History,
  House,
  LogOut,
  Menu,
  MessageSquare,
  MoreVertical,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Package,
  Search,
  Send,
  Settings,
  Store,
  ShoppingBag,
  Spade,
  Sun,
  Ticket,
  Trophy,
  WalletCards,
  X,
} from 'lucide-react';
import { ErrorBoundary } from '@/components/error-boundary';
import {
  CustomForgotPasswordPage,
  CustomSignInPage,
  CustomSignUpPage,
} from '@/components/auth/CustomAuthPages';
import { HomeDashboard, type DepositStats } from '@/components/account/HomeDashboard';
import { TelegramJoinPrompt } from '@/components/account/TelegramJoinPrompt';
import { ReferralPage } from '@/components/account/ReferralPage';
import { DepositPage } from '@/components/account/DepositPage';
import { RedeemCodePage } from '@/components/account/RedeemCodePage';
import { LeaderboardPage } from '@/components/account/LeaderboardPage';
import { VipPage } from '@/components/account/VipPage';
import {
  CreateTicketPage,
  MyTicketsPage,
  TicketDetailsPage,
} from '@/components/account/TicketsPages';
import { ApplyRolesPage } from '@/components/account/ApplyRolesPage';
import { AccountSettingsPage } from '@/components/account/AccountSettingsPage';
import { MyDepositsPage } from '@/components/account/MyDepositsPage';
import { MyOrdersPage } from '@/components/account/MyOrdersPage';
import { BuyCardsPage } from '@/components/account/BuyCardsPage';
import { AdminDashboard } from '@/components/admin/AdminDashboard';

const clerkPubKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);
const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;
const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');

function stripBase(path: string): string {
  return basePath && path.startsWith(basePath)
    ? path.slice(basePath.length) || '/'
    : path;
}

if (!clerkPubKey) {
  throw new Error('Missing VITE_CLERK_PUBLISHABLE_KEY in .env file');
}

const clerkAppearance = {
  theme: shadcn,
  cssLayerName: 'clerk',
  options: {
    socialButtonsPlacement: 'top' as const,
    socialButtonsVariant: 'blockButton' as const,
    logoPlacement: 'inside' as const,
    logoLinkUrl: basePath || '/',
    logoImageUrl: `${window.location.origin}${basePath}/loofy-character-transparent.png`,
  },
  variables: {
    colorPrimary: '#83e2c2',
    colorForeground: '#ecece7',
    colorMutedForeground: '#a3a7a6',
    colorDanger: '#f17c79',
    colorBackground: '#15181b',
    colorInput: '#101316',
    colorInputForeground: '#f0f0eb',
    colorNeutral: '#ecece7',
    fontFamily: "'DM Sans', sans-serif",
    borderRadius: '0.7rem',
  },
  elements: {
    rootBox: 'cl-rootBox',
    cardBox: 'bg-transparent border-0 shadow-none rounded-none w-[250px] max-w-full overflow-visible',
    card: '!shadow-none !border-0 !bg-transparent !rounded-none',
    footer: '!shadow-none !border-0 !bg-transparent !rounded-none',
    headerTitle: 'text-[#f1f0e9] font-semibold tracking-[-0.03em]',
    headerSubtitle: 'text-[#a3a7a6]',
    socialButtonsBlockButtonText: 'text-[#e6e8e3] font-medium',
    formFieldLabel: 'text-[#d7dad4] font-medium',
    footerActionLink: 'text-[#8be2c1] font-semibold',
    footerActionText: 'text-[#a3a7a6]',
    dividerText: 'text-[#858c8b]',
    identityPreviewEditButton: 'text-[#8be2c1]',
    formFieldSuccessText: 'text-[#8be2c1]',
    alertText: 'text-[#f0d1cb]',
    logoBox: 'hidden',
    logoImage: 'hidden',
    socialButtonsBlockButton: 'hidden',
    formButtonPrimary: 'bg-[#83e2c2] text-[#101714] hover:bg-[#a0ecd2] shadow-none',
    formFieldInput: 'bg-[#101316] border-[#353d3e] text-[#f0f0eb]',
    footerAction: 'pt-4',
    dividerLine: 'bg-[#343b3c]',
    alert: 'bg-[#2b1c1b] border-[#69403c]',
    otpCodeFieldInput: 'bg-[#101316] border-[#353d3e] text-[#f0f0eb]',
    formFieldRow: 'gap-2',
    main: 'gap-5',
  },
};

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <a href={basePath || '/'} className={`inline-flex items-center ${compact ? 'gap-2' : 'gap-2.5'} no-underline`} aria-label="Loofy.cc home" data-testid="brand-home">
      <img
        src={`${basePath}/loofy-character-transparent.png`}
        alt="Loofy mascot"
        className={`brand-mark ${compact ? 'brand-mark-compact' : 'brand-mark-large'}`}
      />
      <span className={`brand-wordmark text-[#f0f1eb] ${compact ? 'text-[19px]' : 'text-[22px]'}`}>loofy<span className="text-[#ef4444]">.cc</span></span>
    </a>
  );
}

function LegalFooter({ className = '', showLegalLinks = true }: { className?: string; showLegalLinks?: boolean }) {
  return (
    <footer className={`legal-footer ${className}`}>
      <div className="legal-footer-holiday">🎄 Merry Christmas! 🎅</div>
      {showLegalLinks && (
        <div className="legal-footer-links">
          <a href={`${basePath}/privacy`} data-testid="privacy-link">Privacy Policy</a>
          <span className="legal-footer-dot" aria-hidden="true">·</span>
          <a href={`${basePath}/terms`} data-testid="terms-link">Terms of Service</a>
        </div>
      )}
      <div className="legal-footer-copyright">Currently owned by loofy.cc and all rights reserved</div>
    </footer>
  );
}

function HomeRedirect() {
  return (
    <>
      <Show when="signed-in"><Redirect to="/account" /></Show>
      <Show when="signed-out"><CustomSignInShell /></Show>
    </>
  );
}

function CustomSignInShell() {
  return (
    <main className="page-shell auth-page auth-sign-in">
      <div className="starfield" aria-hidden="true" />
      <div className="auth-brand-top page-enter"><Brand compact /></div>
      <div className="auth-page-content page-enter" data-testid="sign-in-panel">
        <CustomSignInPage />
      </div>
      <LegalFooter className="auth-footer" />
    </main>
  );
}

function ClerkSignInPage() {
  return (
    <main className="page-shell auth-page">
      <div className="starfield" aria-hidden="true" />
      <div className="auth-brand-top page-enter"><Brand compact /></div>
      <div className="auth-page-content page-enter" data-testid="sign-in-panel">
        <SignIn routing="path" path={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} />
      </div>
      <LegalFooter className="auth-footer" />
    </main>
  );
}

function SignInRoute() {
  const [location] = useLocation();
  const route = stripBase(location).split('?')[0].replace(/\/$/, '') || '/';
  return route === '/sign-in' ? <CustomSignInShell /> : <ClerkSignInPage />;
}

function ForgotPasswordShell() {
  return (
    <main className="page-shell auth-page auth-forgot-page">
      <div className="starfield" aria-hidden="true" />
      <div className="auth-brand-top page-enter"><Brand compact /></div>
      <div className="auth-page-content page-enter" data-testid="forgot-password-panel">
        <CustomForgotPasswordPage />
      </div>
      <LegalFooter className="auth-footer" />
    </main>
  );
}

function SignUpPage() {
  return (
    <main className="page-shell auth-page">
      <div className="starfield" aria-hidden="true" />
      <div className="auth-brand-top page-enter"><Brand compact /></div>
      <div className="auth-page-content page-enter" data-testid="sign-up-panel">
        <CustomSignUpPage />
      </div>
      <LegalFooter className="auth-footer" />
    </main>
  );
}

function AccountPage() {
  const { user, isLoaded } = useUser();
  const { getToken } = useAuth();
  const { signOut } = useClerk();
  const [location] = useLocation();
  const accountPath = stripBase(location).replace(/\/$/, '') || '/';
  const isReferralPage = accountPath === '/account/referral';
  const isDepositPage = accountPath === '/account/deposit';
  const isRedeemPage = accountPath === '/account/redeem';
  const isLeaderboardPage = accountPath === '/account/leaderboard';
  const isVipPage = accountPath === '/account/vip';
  const isTicketsPage = accountPath === '/account/tickets';
  const isCreateTicketPage = accountPath === '/account/tickets/create';
  const ticketDetailMatch = accountPath.match(/^\/account\/tickets\/(\d+)$/);
  const ticketDetailId = ticketDetailMatch?.[1] ?? null;
  const isApplyRolesPage = accountPath === '/account/apply-roles';
  const isSettingsPage = accountPath === '/account/settings';
  const isMyDepositsPage = accountPath === '/account/my-deposits';
  const isCardOrdersPage = accountPath === '/account/card-orders';
  const isBuyCardsPage = accountPath === '/account/buy-cards';
  const isAdminPage = accountPath === '/account/admin';
  const [balanceUsd, setBalanceUsd] = useState<number | null>(null);
  const [depositStats, setDepositStats] = useState<DepositStats | null>(null);
  const [isSigningOut, setIsSigningOut] = useState(false);

  const refreshSummary = useCallback(async () => {
    try {
      const token = await getToken();
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(`${import.meta.env.BASE_URL}api/account/summary`, {
        headers,
        credentials: 'same-origin',
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        balanceUsd?: number;
        deposits?: DepositStats;
      };
      if (typeof data.balanceUsd === 'number') setBalanceUsd(data.balanceUsd);
      if (data.deposits) setDepositStats(data.deposits);
    } catch {
      // Keep previous balance state on transient network errors.
    }
  }, [getToken]);

  useEffect(() => {
    if (!isLoaded || !user?.id) return;
    void refreshSummary();
  }, [isLoaded, user?.id, accountPath, refreshSummary]);

  useEffect(() => {
    if (!isLoaded || !user?.id) return;
    let pendingRef: string | null = null;
    try {
      pendingRef = window.localStorage.getItem('loofy:pending-ref');
    } catch {
      return;
    }
    if (!pendingRef) return;

    const claim = async () => {
      try {
        const token = await getToken();
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (token) headers.Authorization = `Bearer ${token}`;
        const res = await fetch(`${import.meta.env.BASE_URL}api/referrals/claim`, {
          method: 'POST',
          headers,
          credentials: 'same-origin',
          body: JSON.stringify({ code: pendingRef }),
        });
        if (res.ok || res.status === 404 || res.status === 400) {
          try {
            window.localStorage.removeItem('loofy:pending-ref');
          } catch {
            // Ignore storage errors.
          }
        }
      } catch {
        // Retry on next mount if transient error.
      }
    };
    void claim();
  }, [isLoaded, user?.id, getToken]);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isLightMode, setIsLightMode] = useState(() => {
    try {
      return window.localStorage.getItem('loofy:account-theme') === 'light';
    } catch {
      return false;
    }
  });
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
  const [isSidebarAccountMenuOpen, setIsSidebarAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const sidebarAccountMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem('loofy:account-theme', isLightMode ? 'light' : 'dark');
    } catch {
      // The theme remains available for this session if storage is blocked.
    }
  }, [isLightMode]);

  useEffect(() => {
    const closeMenuOnOutsideClick = (event: PointerEvent) => {
      if (!accountMenuRef.current?.contains(event.target as Node)) setIsAccountMenuOpen(false);
      if (!sidebarAccountMenuRef.current?.contains(event.target as Node)) setIsSidebarAccountMenuOpen(false);
    };
    const closeMenuOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsAccountMenuOpen(false);
        setIsSidebarAccountMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', closeMenuOnOutsideClick);
    document.addEventListener('keydown', closeMenuOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeMenuOnOutsideClick);
      document.removeEventListener('keydown', closeMenuOnEscape);
    };
  }, []);

  const handleSignOut = async () => {
    setIsSigningOut(true);
    try {
      await signOut({ redirectUrl: basePath || '/' });
    } finally {
      setIsSigningOut(false);
    }
  };

  const email = user?.primaryEmailAddress?.emailAddress ?? '';
  const displayName = user?.firstName?.trim() || email.split('@')[0] || 'Your account';
  const initials = (user?.firstName?.trim() || email.split('@')[0] || 'L')
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || 'L';
  const navGroups = [
    {
      title: 'Main',
      items: [
        { label: 'Home', icon: House },
        { label: 'Buy Cards', icon: CreditCard },
        { label: 'Card Orders', icon: CreditCard },
      ],
    },
    {
      title: 'Wallet',
      items: [
        { label: 'Deposit', icon: WalletCards },
        { label: 'My Deposits', icon: History },
        { label: 'Referral', icon: Gift },
        { label: 'Redeem Code', icon: Ticket },
        { label: 'VIP & Free CC', icon: Crown },
        { label: 'Leaderboard', icon: Trophy },
      ],
    },
    {
      title: 'Support',
      items: [
        { label: 'My Tickets', icon: MessageSquare },
        { label: 'Create Ticket', icon: CircleHelp },
      ],
    },
    {
      title: 'Partner',
      items: [{ label: 'Apply Seller / Reseller', icon: Store }],
    },
    {
      title: 'Account',
      items: [{ label: 'Account Settings', icon: Settings }],
    },
    ...((user?.publicMetadata?.role === 'admin' || user?.publicMetadata?.admin === true)
      ? [{ title: 'Administration', items: [{ label: 'Admin Dashboard', icon: Settings }] }]
      : []),
  ];

  return (
    <main className={`account-shell${isLightMode ? ' account-light' : ''}${isSidebarCollapsed ? ' account-sidebar-collapsed' : ''}`} data-testid="account-shell">
      <div className="account-snow" aria-hidden="true" />
      <button
        type="button"
        aria-label="Close navigation"
        className={`account-overlay ${isSidebarOpen ? 'is-open' : ''}`}
        onClick={() => setIsSidebarOpen(false)}
        tabIndex={isSidebarOpen ? 0 : -1}
        data-testid="button-close-sidebar-overlay"
      />
      <aside className={`account-sidebar ${isSidebarOpen ? 'is-open' : ''}`} aria-label="Account navigation">
        <div className="account-sidebar-top">
          <div className="account-sidebar-brand-wrap">
            <div className="account-sidebar-brand-card">
              <div className="account-brand"><Brand compact /></div>
            </div>
            <div className="account-sidebar-actions">
              <Link
                href="/account/buy-cards"
                className="account-sidebar-action"
                onClick={() => setIsSidebarOpen(false)}
                data-testid="button-sidebar-shop"
              >
                <ShoppingBag size={14} aria-hidden="true" />
                <span>Shop</span>
              </Link>
              <Link
                href="/account/deposit"
                className="account-sidebar-action"
                onClick={() => setIsSidebarOpen(false)}
                data-testid="button-sidebar-deposit"
              >
                <CreditCard size={14} aria-hidden="true" />
                <span>Deposit</span>
              </Link>
            </div>
          </div>
          <button type="button" className="account-sidebar-close" aria-label="Close navigation" onClick={() => setIsSidebarOpen(false)} data-testid="button-close-sidebar">
            <X size={15} />
          </button>
        </div>
        <nav className="account-nav" aria-label="Dashboard sections">
          {navGroups.map((group) => (
            <section className="account-nav-group" key={group.title} aria-label={group.title}>
              <h2 className="account-nav-heading">{group.title}</h2>
              {group.items.map(({ label, icon: Icon }) => {
                const href = label === 'Home'
                  ? '/account'
                  : label === 'Buy Cards'
                    ? '/account/buy-cards'
                    : label === 'Card Orders'
                      ? '/account/card-orders'
                    : label === 'Referral'
                    ? '/account/referral'
                    : label === 'Deposit'
                      ? '/account/deposit'
                      : label === 'My Deposits'
                        ? '/account/my-deposits'
                        : label === 'Redeem Code'
                        ? '/account/redeem'
                        : label === 'Leaderboard'
                          ? '/account/leaderboard'
                          : label === 'VIP & Free CC'
                            ? '/account/vip'
                            : label === 'My Tickets'
                              ? '/account/tickets'
                              : label === 'Create Ticket'
                                ? '/account/tickets/create'
                                : label === 'Apply Seller / Reseller'
                                  ? '/account/apply-roles'
                                  : label === 'Account Settings'
                                    ? '/account/settings'
                                      : label === 'Admin Dashboard'
                                        ? '/account/admin'
                                    : null;
                const active = isBuyCardsPage
                  ? label === 'Buy Cards'
                  : isCardOrdersPage
                    ? label === 'Card Orders'
                  : isReferralPage
                  ? label === 'Referral'
                  : isDepositPage
                    ? label === 'Deposit'
                    : isMyDepositsPage
                      ? label === 'My Deposits'
                      : isRedeemPage
                      ? label === 'Redeem Code'
                      : isLeaderboardPage
                        ? label === 'Leaderboard'
                        : isVipPage
                          ? label === 'VIP & Free CC'
                          : isTicketsPage || Boolean(ticketDetailId)
                            ? label === 'My Tickets'
                            : isCreateTicketPage
                              ? label === 'Create Ticket'
                              : isApplyRolesPage
                                ? label === 'Apply Seller / Reseller'
                                : isSettingsPage
                                  ? label === 'Account Settings'
                                  : isAdminPage
                                    ? label === 'Admin Dashboard'
                                  : label === 'Home' && accountPath === '/account';
                const testId = `nav-item-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

                if (href) {
                  return (
                    <Link
                      href={href}
                      className={`account-nav-item${active ? ' is-current' : ''}`}
                      key={label}
                      aria-current={active ? 'page' : undefined}
                      onClick={() => setIsSidebarOpen(false)}
                      data-testid={testId}
                    >
                      <Icon size={15} strokeWidth={1.8} aria-hidden="true" />
                      <span>{label}</span>
                    </Link>
                  );
                }

                return (
                  <div
                    className="account-nav-item"
                    key={label}
                    aria-disabled="true"
                    aria-label={`${label}, not available yet`}
                    title={`${label} is not available yet`}
                    data-testid={testId}
                  >
                    <Icon size={15} strokeWidth={1.8} aria-hidden="true" />
                    <span>{label}</span>
                  </div>
                );
              })}
            </section>
          ))}
        </nav>
        <div className="account-sidebar-bottom">
          <a
            className="account-telegram"
            href="https://t.me/+7LuolzxLwjQwMGU5"
            title="Join the Loofy.cc Telegram community"
            data-testid="link-telegram"
          >
            <Send size={15} strokeWidth={1.8} aria-hidden="true" />
            <span>Join Telegram</span>
          </a>
          <div className="account-sidebar-profile-wrap" ref={sidebarAccountMenuRef}>
            {isSidebarAccountMenuOpen && (
              <div className="account-sidebar-profile-menu" role="menu" aria-label="Account menu" data-testid="sidebar-account-menu">
                <div className="account-sidebar-profile-identity">
                  <div className="account-avatar" aria-hidden="true">{initials}</div>
                  <div className="account-user-copy">
                    <div className="account-user-name">{isLoaded ? displayName : 'Loading account'}</div>
                    <div className="account-user-email">{isLoaded ? (email || 'Email unavailable') : ' '}</div>
                  </div>
                </div>
                <div className="account-sidebar-profile-divider" />
                <button
                  type="button"
                  role="menuitem"
                  className="account-sidebar-profile-logout"
                  onClick={() => {
                    setIsSidebarAccountMenuOpen(false);
                    void handleSignOut();
                  }}
                  disabled={isSigningOut}
                  data-testid="sidebar-menu-sign-out"
                >
                  <LogOut size={14} aria-hidden="true" />
                  {isSigningOut ? 'Logging out…' : 'Log out'}
                </button>
              </div>
            )}
            <div className="account-user-card" data-testid="account-identity">
              <div className="account-avatar" aria-label={`Initials ${initials}`} data-testid="account-avatar">{initials}</div>
              <div className="account-user-copy">
                <div className="account-user-name" data-testid="text-account-name">{isLoaded ? displayName : 'Loading account'}</div>
                <div className="account-user-email" data-testid="text-account-email">{isLoaded ? (email || 'Email unavailable') : ' '}</div>
              </div>
              <button
                type="button"
                className="account-user-menu"
                aria-label="Open account menu"
                aria-haspopup="menu"
                aria-expanded={isSidebarAccountMenuOpen}
                onClick={() => setIsSidebarAccountMenuOpen((open) => !open)}
                data-testid="button-sidebar-account-menu"
              >
                <MoreVertical size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      <div className="account-workspace">
        <header className="account-topbar">
          <div className="account-topbar-left">
            <button
              type="button"
              className="account-menu-toggle"
              aria-label={isSidebarOpen ? 'Close navigation' : 'Open navigation'}
              aria-expanded={isSidebarOpen}
              onClick={() => setIsSidebarOpen((open) => !open)}
              data-testid="button-open-sidebar"
            >
              {isSidebarOpen ? <X size={16} /> : <Menu size={16} />}
            </button>
            <button
              type="button"
              className="account-desktop-sidebar-toggle"
              aria-label={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-pressed={isSidebarCollapsed}
              onClick={() => setIsSidebarCollapsed((collapsed) => !collapsed)}
              data-testid="button-toggle-sidebar"
            >
              {isSidebarCollapsed ? <PanelLeftOpen size={15} /> : <PanelLeftClose size={15} />}
            </button>
            <div className="account-crumb" data-testid="text-current-section">
              Dashboard <span>/</span>{' '}
              {isBuyCardsPage
                ? 'Buy Cards'
                : isDepositPage
                ? 'Deposit'
                : isMyDepositsPage
                  ? 'My Deposits'
                  : isReferralPage
                  ? 'Referral'
                  : isRedeemPage
                    ? 'Redeem Code'
                    : isLeaderboardPage
                      ? 'Leaderboard'
                      : isVipPage
                        ? 'VIP'
                        : isTicketsPage
                          ? 'Support Tickets'
                          : isCreateTicketPage
                            ? 'Create Ticket'
                            : ticketDetailId
                              ? 'Ticket Details'
                              : isApplyRolesPage
                                ? 'Seller & Reseller'
                                : isSettingsPage
                                  ? 'Account Management'
                                    : isAdminPage
                                      ? 'Admin Dashboard'
                                  : 'Home'}
            </div>
          </div>
          <div className="account-topbar-right">
            <Link
              href="/account/deposit"
              className="account-balance-pill"
              aria-label={balanceUsd !== null ? `Account balance $${balanceUsd.toFixed(2)}, click to deposit` : 'Account balance loading'}
              data-testid="account-balance"
            >
              <strong>{balanceUsd !== null ? `$${balanceUsd.toFixed(2)}` : '—'}</strong>
              <span aria-hidden="true">+</span>
            </Link>
            <button
              type="button"
              className="account-theme-toggle"
              aria-label={`Switch to ${isLightMode ? 'dark' : 'light'} mode`}
              aria-pressed={isLightMode}
              onClick={() => setIsLightMode((light) => !light)}
              data-testid="button-theme-toggle"
            >
              {isLightMode ? <Moon size={15} /> : <Sun size={15} />}
            </button>
            <div className="account-menu-wrap" ref={accountMenuRef}>
              <button
                type="button"
                className="account-avatar-trigger"
                aria-label="Open account menu"
                aria-haspopup="menu"
                aria-expanded={isAccountMenuOpen}
                onClick={() => setIsAccountMenuOpen((open) => !open)}
                data-testid="button-account-menu"
              >
                <span className="account-avatar account-topbar-avatar" aria-hidden="true">{initials}</span>
                <ChevronDown size={12} aria-hidden="true" />
              </button>
              {isAccountMenuOpen && (
                <div className="account-dropdown" role="menu" aria-label="Account menu" data-testid="account-menu">
                  <div className="account-dropdown-identity">
                    <span className="account-avatar account-dropdown-avatar" aria-hidden="true">{initials}</span>
                    <span className="account-dropdown-copy">
                      <strong>{isLoaded ? displayName : 'Loading account'}</strong>
                      <small>{isLoaded ? (email || 'Email unavailable') : ''}</small>
                    </span>
                  </div>
                  <div className="account-dropdown-divider" />
                  <div className="account-dropdown-inert" role="menuitem" aria-disabled="true" title="Account Management is not available yet">
                    <Settings size={14} aria-hidden="true" />
                    <span>Account Management</span>
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    className="account-dropdown-logout"
                    onClick={() => {
                      setIsAccountMenuOpen(false);
                      void handleSignOut();
                    }}
                    disabled={isSigningOut}
                    data-testid="menu-sign-out"
                  >
                    <LogOut size={14} aria-hidden="true" />
                    {isSigningOut ? 'Logging out…' : 'Log out'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        <section className="account-main">
          <div className="account-content">
            {!isLoaded ? (
              <div className="account-loading" aria-label="Loading account" data-testid="account-loading">
                <div className="account-loading-line" style={{ width: 82 }} />
                <div className="account-loading-line" style={{ width: 280, height: 36, marginTop: 19 }} />
                <div className="account-loading-line" style={{ width: 220, marginTop: 13 }} />
              </div>
            ) : isDepositPage ? (
              <DepositPage onBalanceUpdated={() => void refreshSummary()} />
            ) : isReferralPage ? (
              <ReferralPage />
            ) : isRedeemPage ? (
              <RedeemCodePage onBalanceUpdated={() => void refreshSummary()} />
            ) : isLeaderboardPage ? (
              <LeaderboardPage />
            ) : isVipPage ? (
              <VipPage />
            ) : isTicketsPage ? (
              <MyTicketsPage />
            ) : isCreateTicketPage ? (
              <CreateTicketPage />
            ) : ticketDetailId ? (
              <TicketDetailsPage ticketId={ticketDetailId} />
            ) : isApplyRolesPage ? (
              <ApplyRolesPage />
            ) : isSettingsPage ? (
              <AccountSettingsPage />
            ) : isMyDepositsPage ? (
              <MyDepositsPage />
            ) : isCardOrdersPage ? (
              <MyOrdersPage />
            ) : isBuyCardsPage ? (
              <BuyCardsPage balanceUsd={balanceUsd} onBalanceUpdated={() => void refreshSummary()} />
            ) : isAdminPage ? (
              <AdminDashboard />
            ) : (
              <HomeDashboard balanceUsd={balanceUsd} depositStats={depositStats} />
            )}
          </div>
        </section>
        <LegalFooter className="account-footer" showLegalLinks={false} />
        {isLoaded && user?.id && <TelegramJoinPrompt userId={user.id} />}
      </div>
    </main>
  );
}

function AccountRoute() {
  return (
    <>
      <Show when="signed-in"><AccountPage /></Show>
      <Show when="signed-out"><Redirect to="/" /></Show>
    </>
  );
}

const policies = {
  terms: {
    heading: 'Terms of Service',
    sections: [
      ['Acceptance of Terms', 'By accessing and using this service, you accept and agree to be bound by the terms and provision of this agreement.'],
      ['Use License', 'Permission is granted to temporarily access the materials on our website for personal, non-commercial transitory viewing only.'],
      ['User Account', 'You are responsible for maintaining the confidentiality of your account and password. You agree to accept responsibility for all activities that occur under your account.'],
      ['Prohibited Uses', 'You may not use our service in any way that causes, or may cause, damage to the service or impairment of the availability or accessibility of the service.'],
      ['Limitation of Liability', 'In no event shall our company or its suppliers be liable for any damages arising out of the use or inability to use the materials on our service.'],
      ['Changes to Terms', 'We reserve the right to revise these terms of service at any time without notice. By using this service you are agreeing to be bound by the then current version of these terms.'],
    ],
  },
  privacy: {
    heading: 'Privacy Policy',
    sections: [
      ['Information We Collect', 'We collect information that you provide directly to us, such as when you create an account, make a purchase, or contact us for support.'],
      ['How We Use Your Information', 'We use the information we collect to provide, maintain, and improve our services, process transactions, and communicate with you.'],
      ['Information Sharing', 'We do not sell, trade, or rent your personal information to third parties. We may share your information only in certain limited circumstances as described in this policy.'],
      ['Data Security', 'We implement appropriate technical and organizational measures to protect your personal information against unauthorized access, alteration, disclosure, or destruction.'],
      ['Your Rights', 'You have the right to access, update, or delete your personal information at any time. You may also opt out of certain communications from us.'],
      ['Cookies and Tracking', 'We use cookies and similar tracking technologies to track activity on our service and hold certain data to improve your experience.'],
      ['Changes to This Policy', 'We may update our Privacy Policy from time to time. We will notify you of any changes by posting the new Privacy Policy on this page.'],
    ],
  },
};

function PolicyPage({ kind }: { kind: 'terms' | 'privacy' }) {
  const policy = policies[kind];
  const [currentDate, setCurrentDate] = useState(() => new Date());
  useEffect(() => {
    const nextMidnight = new Date();
    nextMidnight.setHours(24, 0, 0, 0);
    const timeout = window.setTimeout(
      () => setCurrentDate(new Date()),
      Math.max(0, nextMidnight.getTime() - Date.now()),
    );
    return () => window.clearTimeout(timeout);
  }, [currentDate]);
  const lastUpdated = new Intl.DateTimeFormat('en-US').format(currentDate);
  return (
    <main className="page-shell policy-page">
      <div className="starfield" aria-hidden="true" />
      <div className="policy-brand page-enter"><Brand compact /></div>
      <article className="policy-content policy-wrap page-enter">
        <h1>{policy.heading}</h1>
        <p className="policy-date">Last updated: {lastUpdated}</p>
        <div className="policy-sections">
          {policy.sections.map(([title, text], index) => (
            <section key={title} className="policy-section">
              <h2>{index + 1}. {title}</h2>
              <p>{text}</p>
            </section>
          ))}
        </div>
        <div className="policy-actions">
          <Link href={`${basePath}/sign-up`} data-testid="policy-register">Back to Register</Link>
          <Link href={`${basePath}/sign-in`} data-testid="policy-login">Back to Login</Link>
        </div>
      </article>
      <LegalFooter className="policy-footer" />
    </main>
  );
}

function NotFound() {
  const [, setLocation] = useLocation();
  return (
    <main className="page-shell flex min-h-[100dvh] items-center justify-center px-5">
      <div className="starfield" aria-hidden="true" />
      <section className="relative z-[1] text-center">
        <Brand compact />
        <p className="mt-10 font-mono text-xs text-[#83e2c2]">404 / not found</p>
        <h1 className="mt-3 font-['Manrope'] text-3xl font-semibold tracking-[-.05em]">That page wandered off.</h1>
        <button type="button" onClick={() => setLocation('/')} className="mt-6 rounded-lg bg-[#83e2c2] px-5 py-3 text-sm font-bold text-[#101714] hover:bg-[#a1edd3]" data-testid="not-found-home">Return home</button>
      </section>
    </main>
  );
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function ClerkProviderWithRoutes() {
  const [, setLocation] = useLocation();
  return (
    <ClerkProvider
      publishableKey={clerkPubKey}
      proxyUrl={clerkProxyUrl}
      appearance={clerkAppearance}
      signInUrl={`${basePath}/sign-in`}
      signUpUrl={`${basePath}/sign-up`}
      localization={{
        signIn: { start: { title: 'Login to your account', subtitle: 'Enter your email to continue.' } },
        signUp: { start: { title: 'Create your account', subtitle: 'Enter your details to get started.' } },
      }}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      <ClerkLoading>
        <main className="page-shell flex min-h-[100dvh] items-center justify-center px-5">
          <div className="starfield" aria-hidden="true" />
          <div className="relative z-[1] flex flex-col items-center">
            <Brand compact />
            <div className="mt-8 w-[250px] animate-pulse space-y-3" aria-label="Loading Loofy">
              <div className="h-3 rounded-full bg-[#252d2b]" />
              <div className="h-3 w-2/3 rounded-full bg-[#202725]" />
            </div>
          </div>
        </main>
      </ClerkLoading>
      <ClerkLoaded>
        <RoutedErrorBoundary>
          <Switch>
            <Route path="/" component={HomeRedirect} />
            <Route path="/account/buy-cards" component={AccountRoute} />
            <Route path="/account/deposit" component={AccountRoute} />
            <Route path="/account/my-deposits" component={AccountRoute} />
            <Route path="/account/card-orders" component={AccountRoute} />
            <Route path="/account/redeem" component={AccountRoute} />
            <Route path="/account/leaderboard" component={AccountRoute} />
            <Route path="/account/vip" component={AccountRoute} />
            <Route path="/account/tickets/create" component={AccountRoute} />
            <Route path="/account/tickets/:id" component={AccountRoute} />
            <Route path="/account/tickets" component={AccountRoute} />
            <Route path="/account/apply-roles" component={AccountRoute} />
            <Route path="/account/settings" component={AccountRoute} />
            <Route path="/account/admin" component={AccountRoute} />
            <Route path="/account/referral" component={AccountRoute} />
            <Route path="/account" component={AccountRoute} />
            <Route path="/forgot-password" component={ForgotPasswordShell} />
            <Route path="/sign-in/forgot-password" component={ForgotPasswordShell} />
            <Route path="/sign-in" component={SignInRoute} />
            <Route path="/sign-in/*?" component={ClerkSignInPage} />
            <Route path="/sign-in/*?" component={ClerkSignInPage} />
            <Route path="/sign-up/*?" component={SignUpPage} />
            <Route path="/terms"><PolicyPage kind="terms" /></Route>
            <Route path="/privacy"><PolicyPage kind="privacy" /></Route>
            <Route component={NotFound} />
          </Switch>
        </RoutedErrorBoundary>
      </ClerkLoaded>
    </ClerkProvider>
  );
}

function App() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get('ref')?.trim().toUpperCase();
    if (ref && /^[A-Z0-9]{4,32}$/.test(ref)) {
      try {
        window.localStorage.setItem('loofy:pending-ref', ref);
      } catch {
        // Ignore storage errors.
      }
    }
  }, []);

  return (
    <WouterRouter base={basePath}>
      <ClerkProviderWithRoutes />
    </WouterRouter>
  );
}

export default App;
