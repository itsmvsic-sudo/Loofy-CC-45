import { type ReactNode, useState } from 'react';
import {
  ClerkLoaded,
  ClerkLoading,
  ClerkProvider,
  Show,
  SignIn,
  SignUp,
  useClerk,
  useUser,
} from '@clerk/react';
import { publishableKeyFromHost } from '@clerk/react/internal';
import { shadcn } from '@clerk/themes';
import { Link, Route, Switch, Redirect, useLocation, Router as WouterRouter } from 'wouter';
import { ErrorBoundary } from '@/components/error-boundary';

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
    logoImageUrl: `${window.location.origin}${basePath}/logo.svg`,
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
    <a href={basePath || '/'} className={`inline-flex items-center ${compact ? 'gap-1.5' : 'gap-2.5'} no-underline`} aria-label="Loofy.cc home" data-testid="brand-home">
      <img src={`${basePath}/logo.svg`} alt="" className={compact ? 'h-5 w-5' : 'h-8 w-8'} />
      <span className={`brand-wordmark text-[#f0f1eb] ${compact ? 'text-[15px]' : 'text-[20px]'}`}>loofy<span className="text-[#83e2c2]">.</span>cc</span>
    </a>
  );
}

function LegalFooter() {
  return (
    <footer className="mt-10 flex items-center justify-center gap-3 text-[11px] tracking-[.02em] text-[#7f8785]">
      <a className="transition-colors hover:text-[#b9c9c2]" href={`${basePath}/privacy`} data-testid="privacy-link">Privacy</a>
      <span className="h-1 w-1 rounded-full bg-[#4b5552]" aria-hidden="true" />
      <a className="transition-colors hover:text-[#b9c9c2]" href={`${basePath}/terms`} data-testid="terms-link">Terms</a>
    </footer>
  );
}

function Home() {
  return (
    <main className="page-shell flex min-h-[100dvh] flex-col items-center justify-center px-5 py-10">
      <div className="starfield" aria-hidden="true" />
      <div className="page-enter relative z-[1] flex w-full max-w-[620px] flex-col items-center text-center">
        <Brand />
        <div className="mt-16 flex items-center gap-2 rounded-full border border-[#34413d] bg-[#111714]/80 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[.18em] text-[#a8d9c7]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#83e2c2]" />
          Your corner of the internet
        </div>
        <h1 className="mt-7 max-w-[580px] font-['Manrope'] text-[clamp(2.75rem,8vw,5.2rem)] font-semibold leading-[.99] tracking-[-.075em] text-[#f1f0e9]">
          A little space<br /><span className="text-[#83e2c2]">that’s yours.</span>
        </h1>
        <p className="mt-6 max-w-[390px] text-[15px] leading-7 text-[#a3aaa7]">
          Welcome to Loofy. Sign in to your account, or make a new one to get started.
        </p>
        <div className="mt-9 flex w-full max-w-[370px] flex-col gap-3 sm:flex-row">
          <a href={`${basePath}/sign-in`} data-testid="welcome-sign-in" className="inline-flex h-12 flex-1 items-center justify-center rounded-xl border border-[#37413f] bg-[#171c1d] px-6 text-sm font-semibold text-[#e8ece7] transition-all hover:-translate-y-0.5 hover:border-[#667b72] hover:bg-[#1e2625]">
            Sign in
          </a>
          <a href={`${basePath}/sign-up`} data-testid="welcome-sign-up" className="inline-flex h-12 flex-1 items-center justify-center rounded-xl bg-[#83e2c2] px-6 text-sm font-bold text-[#0f1915] transition-all hover:-translate-y-0.5 hover:bg-[#a1edd3]">
            Create account <span className="ml-2 text-lg leading-none" aria-hidden="true">↗</span>
          </a>
        </div>
        <div className="mt-16 flex items-center gap-2 text-[11px] text-[#747d79]">
          <span className="inline-block h-px w-8 bg-[#303835]" />
          A quieter way to arrive.
          <span className="inline-block h-px w-8 bg-[#303835]" />
        </div>
        <LegalFooter />
      </div>
    </main>
  );
}

function HomeRedirect() {
  return (
    <>
      <Show when="signed-in"><Redirect to="/account" /></Show>
      <Show when="signed-out"><Home /></Show>
    </>
  );
}

function SignInPage() {
  return (
    <main className="page-shell auth-page">
      <div className="starfield" aria-hidden="true" />
      <div className="auth-page-content page-enter" data-testid="sign-in-panel">
        <div className="auth-brand"><Brand compact /></div>
        <SignIn routing="path" path={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} />
        <LegalFooter />
      </div>
    </main>
  );
}

function SignUpPage() {
  return (
    <main className="page-shell auth-page">
      <div className="starfield" aria-hidden="true" />
      <div className="auth-page-content page-enter" data-testid="sign-up-panel">
        <div className="auth-brand"><Brand compact /></div>
        <SignUp routing="path" path={`${basePath}/sign-up`} signInUrl={`${basePath}/sign-in`} />
        <LegalFooter />
      </div>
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
  return (
    <main className="page-shell policy-page">
      <div className="starfield" aria-hidden="true" />
      <div className="policy-wrap page-enter">
        <div className="policy-brand"><Brand compact /></div>
        <article className="policy-content">
          <h1>{policy.heading}</h1>
          <p className="policy-date">Last updated: December 17, 2026</p>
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
          <p className="policy-draft">Starter copy — review before launch.</p>
        </article>
      </div>
    </main>
  );
}

function ForgotPasswordRedirect() {
  return <Redirect to="/sign-in/forgot-password" />;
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
        signIn: { start: { title: 'Welcome back', subtitle: 'Sign in to return to your Loofy space.' } },
        signUp: { start: { title: 'Make yourself at home', subtitle: 'Create an account to get started.' } },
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
            <Route path="/forgot-password" component={ForgotPasswordRedirect} />
            <Route path="/sign-in/*?" component={SignInPage} />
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
