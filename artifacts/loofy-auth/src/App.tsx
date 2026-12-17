import { type ReactNode, useEffect, useState } from 'react';
import {
  ClerkLoaded,
  ClerkLoading,
  ClerkProvider,
  Show,
  SignIn,
  useClerk,
  useUser,
} from '@clerk/react';
import { publishableKeyFromHost } from '@clerk/react/internal';
import { shadcn } from '@clerk/themes';
import { Link, Route, Switch, Redirect, useLocation, Router as WouterRouter } from 'wouter';
import { ErrorBoundary } from '@/components/error-boundary';
import {
  CustomForgotPasswordPage,
  CustomSignInPage,
  CustomSignUpPage,
} from '@/components/auth/CustomAuthPages';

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

function LegalFooter({ className = '' }: { className?: string }) {
  return (
    <footer className={`mt-auto pt-10 flex items-center justify-center gap-3 text-[12px] tracking-[.02em] text-[#7f8785] ${className}`}>
      <a className="transition-colors hover:text-[#b9c9c2]" href={`${basePath}/privacy`} data-testid="privacy-link">Privacy Policy</a>
      <span className="h-1 w-1 rounded-full bg-[#4b5552]" aria-hidden="true" />
      <a className="transition-colors hover:text-[#b9c9c2]" href={`${basePath}/terms`} data-testid="terms-link">Terms of Service</a>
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
  const { signOut } = useClerk();
  const [isSigningOut, setIsSigningOut] = useState(false);

  const handleSignOut = async () => {
    setIsSigningOut(true);
    try {
      await signOut({ redirectUrl: basePath || '/' });
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <main className="page-shell flex min-h-[100dvh] flex-col px-6 py-7 sm:px-10">
      <div className="starfield" aria-hidden="true" />
      <header className="relative z-[1] flex w-full items-center justify-between">
        <Brand compact />
        <button type="button" onClick={handleSignOut} disabled={isSigningOut} data-testid="sign-out" className="rounded-lg border border-[#343c3b] bg-[#151a1b] px-4 py-2 text-xs font-semibold text-[#c6cfca] transition-colors hover:border-[#65766e] hover:text-white disabled:cursor-wait disabled:opacity-60">
          {isSigningOut ? 'Signing out…' : 'Sign out'}
        </button>
      </header>
      <section className="relative z-[1] mx-auto flex w-full max-w-[740px] flex-1 flex-col justify-center py-20">
        {!isLoaded ? (
          <div className="animate-pulse" aria-label="Loading account">
            <div className="h-3 w-24 rounded bg-[#28302e]" />
            <div className="mt-5 h-10 w-64 rounded bg-[#202725]" />
            <div className="mt-4 h-4 w-52 rounded bg-[#202725]" />
          </div>
        ) : (
          <>
            <p className="text-[11px] font-semibold uppercase tracking-[.2em] text-[#83e2c2]">Account portal</p>
            <h1 className="mt-4 font-['Manrope'] text-4xl font-semibold tracking-[-.06em] text-[#f1f0e9] sm:text-5xl">
              Good to see you{user?.firstName ? `, ${user.firstName}` : ''}.
            </h1>
            <p className="mt-4 max-w-[430px] text-sm leading-6 text-[#a3aaa7]">
              You’re signed in to Loofy.cc. Your account space is ready; more is on the way.
            </p>
            <div className="mt-10 max-w-[460px] border-t border-[#2a3230] pt-6">
              <div className="text-[10px] font-semibold uppercase tracking-[.15em] text-[#74807b]">Signed in as</div>
              <div className="mt-2 text-sm text-[#e1e5df]">{user?.primaryEmailAddress?.emailAddress ?? 'Account email unavailable'}</div>
            </div>
          </>
        )}
      </section>
      <div className="relative z-[1]"><LegalFooter /></div>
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
  return (
    <WouterRouter base={basePath}>
      <ClerkProviderWithRoutes />
    </WouterRouter>
  );
}

export default App;
