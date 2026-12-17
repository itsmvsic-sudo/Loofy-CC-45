import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Eye, EyeOff, RefreshCw, X } from 'lucide-react';
import { useSignIn, useSignUp } from '@clerk/react';
import { Link, useLocation } from 'wouter';
import { createCaptchaChallenge, verifyCaptchaChallenge } from '@workspace/api-client-react';

const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');

function getMessage(error: unknown) {
  if (error && typeof error === 'object' && 'message' in error) {
    return String(error.message);
  }
  return 'Something went wrong. Please try again.';
}

function finishRoute() {
  return `${basePath}/account`;
}

function generatePassword() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*';
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join('');
}

function useTextCaptcha() {
  const [challenge, setChallenge] = useState<Awaited<ReturnType<typeof createCaptchaChallenge>> | null>(null);
  const [code, setCode] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isChecking, setIsChecking] = useState(false);
  const [error, setError] = useState('');
  const initialized = useRef(false);
  const refreshSequence = useRef(0);
  const imageSvg = challenge?.imageSvg ?? '';
  const challengeId = challenge?.challengeId ?? '';
  const verificationToken = challenge?.verificationToken ?? '';

  const refresh = useCallback(async () => {
    const requestSequence = ++refreshSequence.current;
    setIsLoading(true);
    setError('');
    try {
      const nextChallenge = await createCaptchaChallenge({ credentials: 'same-origin' });
      if (requestSequence !== refreshSequence.current) return false;
      setChallenge(nextChallenge);
      setCode('');
      return true;
    } catch {
      if (requestSequence === refreshSequence.current) {
        setChallenge(null);
        setError('Could not load the CAPTCHA. Try refreshing.');
      }
      return false;
    } finally {
      if (requestSequence === refreshSequence.current) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    void refresh();
  }, [refresh]);

  const verify = useCallback(async () => {
    if (code.length !== 5) {
      setError('Enter all five digits shown.');
      return false;
    }
    if (!challengeId || !verificationToken) {
      setError('Refresh the CAPTCHA and try again.');
      return false;
    }
    setIsChecking(true);
    setError('');
    try {
      await verifyCaptchaChallenge(
        { challengeId, code, verificationToken },
        { credentials: 'same-origin' },
      );
      setCode('');
      void refresh();
      return true;
    } catch {
      setCode('');
      const refreshed = await refresh();
      setError(
        refreshed
          ? 'That code did not match. Try the new image.'
          : 'CAPTCHA verification is unavailable. Try refreshing.',
      );
      return false;
    } finally {
      setIsChecking(false);
    }
  }, [challengeId, code, refresh, verificationToken]);

  return {
    imageSvg,
    challengeId,
    code,
    setCode,
    error,
    isBusy: isLoading || isChecking,
    isReady: Boolean(verificationToken),
    refresh,
    verify,
  };
}

type TextCaptchaState = ReturnType<typeof useTextCaptcha>;

function TextCaptcha({ captcha }: { captcha: TextCaptchaState }) {
  const imageUrl = captcha.imageSvg
    ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(captcha.imageSvg)}`
    : '';

  return (
    <div className="captcha-wrap">
      <div className="captcha-row">
        <div className="captcha-image">
          {imageUrl ? (
            <img alt="CAPTCHA code image" data-testid="captcha-image" src={imageUrl} />
          ) : (
            <span>{captcha.isBusy ? 'Loading…' : 'Unavailable'}</span>
          )}
        </div>
        <input
          aria-label="Enter the CAPTCHA code"
          autoComplete="off"
          data-testid="input-captcha-code"
          inputMode="numeric"
          maxLength={5}
          onChange={(event) => captcha.setCode(event.target.value.replace(/\D/g, '').slice(0, 5))}
          placeholder="Enter code"
          spellCheck={false}
          value={captcha.code}
        />
        <button
          aria-label="Refresh CAPTCHA"
          className="captcha-refresh"
          data-testid="button-refresh-captcha"
          disabled={captcha.isBusy}
          onClick={() => void captcha.refresh()}
          type="button"
        >
          <RefreshCw size={17} />
        </button>
      </div>
      <AuthToast message={captcha.error} testId="captcha-error" />
    </div>
  );
}

function AuthToast({ message, testId = 'auth-toast' }: { message: string; testId?: string }) {
  const [visible, setVisible] = useState(Boolean(message));

  useEffect(() => {
    setVisible(Boolean(message));
    if (!message) return;
    const timeout = window.setTimeout(() => setVisible(false), 5000);
    return () => window.clearTimeout(timeout);
  }, [message]);

  if (!message || !visible) return null;
  return createPortal(
    <div className="auth-toast" role="status" aria-live="polite" data-testid={testId}>
      <span>{message}</span>
      <button aria-label="Dismiss notification" onClick={() => setVisible(false)} type="button">
        <X size={15} />
      </button>
    </div>,
    document.body,
  );
}

export function CustomSignInPage() {
  const { signIn, fetchStatus } = useSignIn();
  const captcha = useTextCaptcha();
  const [, setLocation] = useLocation();
  const [email, setEmail] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'credentials' | 'verification'>('credentials');
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState('');
  const loading = fetchStatus === 'fetching';

  useEffect(() => {
    const rememberedEmail = window.localStorage.getItem('loofy-auth:remembered-email');
    if (rememberedEmail) {
      setEmail(rememberedEmail);
      setRememberMe(true);
    }
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage('');
    if (!(await captcha.verify())) return;
    if (rememberMe) {
      window.localStorage.setItem('loofy-auth:remembered-email', email.trim());
    } else {
      window.localStorage.removeItem('loofy-auth:remembered-email');
    }

    try {
      const { error } = await signIn.password({ identifier: email.trim(), password });
      if (error) {
        setMessage(error.message);
        return;
      }

      if (signIn.status === 'complete') {
        const { error: finalizeError } = await signIn.finalize();
        if (finalizeError) {
          setMessage(finalizeError.message);
          return;
        }
        setLocation('/account');
        return;
      }

      if (signIn.status === 'needs_second_factor' || signIn.status === 'needs_client_trust') {
        const emailCodeAvailable = signIn.supportedSecondFactors?.some(
          (factor) => factor.strategy === 'email_code',
        );
        if (emailCodeAvailable) {
          const { error: codeError } = await signIn.mfa.sendEmailCode();
          if (codeError) {
            setMessage(codeError.message);
            return;
          }
          setStep('verification');
        } else {
          setLocation('/sign-in/default');
        }
      } else {
        setMessage('This sign-in needs another step. Continue with the secure sign-in flow.');
      }
    } catch (error) {
      setMessage(getMessage(error));
    }
  };

  const handleVerification = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage('');
    try {
      const { error } = await signIn.mfa.verifyEmailCode({ code: code.trim() });
      if (error) {
        setMessage(error.message);
        return;
      }
      if (signIn.status === 'complete') {
        const { error: finalizeError } = await signIn.finalize();
        if (finalizeError) {
          setMessage(finalizeError.message);
          return;
        }
        setLocation('/account');
      }
    } catch (error) {
      setMessage(getMessage(error));
    }
  };

  return (
    <section className="auth-form-wrap">
      <header className="auth-copy">
        <h1>{step === 'verification' ? 'Verify your sign-in' : 'Login to your account'}</h1>
        <p>
          {step === 'verification'
            ? `Enter the code sent to ${email}.`
            : 'Enter your email and password to continue.'}
        </p>
      </header>

      {step === 'credentials' ? (
        <form className="auth-form" onSubmit={handleSubmit}>
          <label className="auth-field">
            <span>Username or email</span>
            <input
              autoComplete="username"
              autoFocus
              data-testid="input-login-email"
              onChange={(event) => setEmail(event.target.value)}
              placeholder="Username or email"
              required
              type="text"
              value={email}
            />
          </label>
          <label className="auth-field">
            <span>Password</span>
            <span className="auth-password">
              <input
                autoComplete="current-password"
                data-testid="input-login-password"
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter your password"
                required
                type={showPassword ? 'text' : 'password'}
                value={password}
              />
              <button
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="auth-eye"
                data-testid="toggle-login-password"
                onClick={() => setShowPassword((current) => !current)}
                type="button"
              >
                {showPassword ? <EyeOff size={13} /> : <Eye size={13} />}
              </button>
            </span>
          </label>
          <div className="auth-options">
            <label className="auth-remember">
              <input
                checked={rememberMe}
                data-testid="checkbox-remember-me"
                onChange={(event) => setRememberMe(event.target.checked)}
                type="checkbox"
              />
              <span>Remember me</span>
            </label>
            <Link href={`${basePath}/forgot-password`} data-testid="forgot-password-link">
              Forgot password?
            </Link>
          </div>
          <TextCaptcha captcha={captcha} />
          <AuthToast message={message} testId="login-error" />
          <button className="auth-submit" data-testid="button-login" disabled={loading || captcha.isBusy || !captcha.isReady || captcha.code.length !== 5} type="submit">
            {loading ? 'Signing in…' : 'Login'}
          </button>
        </form>
      ) : (
        <form className="auth-form" onSubmit={handleVerification}>
          <label className="auth-field">
            <span>Email verification code</span>
            <input
              autoComplete="one-time-code"
              autoFocus
              data-testid="input-login-code"
              inputMode="numeric"
              onChange={(event) => setCode(event.target.value)}
              placeholder="Enter your code"
              required
              value={code}
            />
          </label>
          <AuthToast message={message} />
          <button className="auth-submit" data-testid="button-verify-login" disabled={loading} type="submit">
            {loading ? 'Verifying…' : 'Verify'}
          </button>
          <button
            className="auth-secondary-action"
            disabled={loading}
            onClick={async () => {
              const { error } = await signIn.mfa.sendEmailCode();
              setMessage(error ? error.message : 'A new code was sent.');
            }}
            type="button"
          >
            Send a new code
          </button>
        </form>
      )}

      <p className="auth-switch">
        Don’t have an account? <Link href={`${basePath}/sign-up`} data-testid="link-signup">Sign up</Link>
      </p>
    </section>
  );
}

export function CustomSignUpPage() {
  const { signUp, fetchStatus } = useSignUp();
  const captcha = useTextCaptcha();
  const [, setLocation] = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [code, setCode] = useState('');
  const [acceptedLegal, setAcceptedLegal] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [step, setStep] = useState<'credentials' | 'verification'>('credentials');
  const [message, setMessage] = useState('');
  const loading = fetchStatus === 'fetching';

  const submitCredentials = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage('');
    if (password !== confirmPassword) {
      setMessage('The passwords do not match.');
      return;
    }
    if (!acceptedLegal) {
      setMessage('Please accept the Terms of Service and Privacy Policy to continue.');
      return;
    }
    if (password.length < 8) {
      setMessage('Use a password with at least 8 characters.');
      return;
    }
    if (!(await captcha.verify())) return;

    try {
      const { error } = await signUp.password({
        emailAddress: email.trim(),
        password,
        legalAccepted: true,
      });
      if (error) {
        setMessage(error.message);
        return;
      }
      if (signUp.status === 'complete') {
        const { error: finalizeError } = await signUp.finalize();
        if (finalizeError) {
          setMessage(finalizeError.message);
          return;
        }
        setLocation('/account');
        return;
      }
      const { error: codeError } = await signUp.verifications.sendEmailCode();
      if (codeError) {
        setMessage(codeError.message);
        return;
      }
      setStep('verification');
    } catch (error) {
      setMessage(getMessage(error));
    }
  };

  const submitVerification = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage('');
    try {
      const { error } = await signUp.verifications.verifyEmailCode({ code: code.trim() });
      if (error) {
        setMessage(error.message);
        return;
      }
      if (signUp.status === 'complete') {
        const { error: finalizeError } = await signUp.finalize();
        if (finalizeError) {
          setMessage(finalizeError.message);
          return;
        }
        setLocation('/account');
      }
    } catch (error) {
      setMessage(getMessage(error));
    }
  };

  const generateAndSetPassword = () => {
    const generated = generatePassword();
    setPassword(generated);
    setConfirmPassword(generated);
    setShowPassword(true);
    setMessage('A strong password was generated. Save it before continuing.');
  };

  return (
    <section className="auth-form-wrap auth-signup">
      <header className="auth-copy">
        <h1>{step === 'verification' ? 'Verify your email' : 'Create your account'}</h1>
        <p>
          {step === 'verification'
            ? `Enter the code sent to ${email}.`
            : 'Create your account to get started.'}
        </p>
      </header>

      {step === 'credentials' ? (
        <form className="auth-form" onSubmit={submitCredentials}>
          <label className="auth-field">
            <span>Email address</span>
            <input
              autoComplete="email"
              autoFocus
              data-testid="input-signup-email"
              onChange={(event) => setEmail(event.target.value)}
              placeholder="Enter your email address"
              required
              type="email"
              value={email}
            />
          </label>
          <div className="auth-field">
            <div className="auth-label-row">
              <label htmlFor="signup-password">Password</label>
              <button className="auth-generate" data-testid="generate-password" onClick={generateAndSetPassword} type="button">
                <RefreshCw size={10} /> Generate password
              </button>
            </div>
            <span className="auth-password">
              <input
                autoComplete="new-password"
                id="signup-password"
                data-testid="input-signup-password"
                minLength={8}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter your password"
                required
                type={showPassword ? 'text' : 'password'}
                value={password}
              />
              <button
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="auth-eye"
                data-testid="toggle-signup-password"
                onClick={() => setShowPassword((current) => !current)}
                type="button"
              >
                {showPassword ? <EyeOff size={13} /> : <Eye size={13} />}
              </button>
            </span>
            <p className="auth-hint">Use at least 8 characters.</p>
          </div>
          <label className="auth-field">
            <span>Confirm password</span>
            <input
              autoComplete="new-password"
              data-testid="input-signup-confirm-password"
              onChange={(event) => setConfirmPassword(event.target.value)}
              placeholder="Confirm your password"
              required
              type={showPassword ? 'text' : 'password'}
              value={confirmPassword}
            />
          </label>
          <label className="auth-terms">
            <input
              checked={acceptedLegal}
              data-testid="checkbox-accept-legal"
              onChange={(event) => setAcceptedLegal(event.target.checked)}
              type="checkbox"
            />
            <span>
              I accept the <Link href={`${basePath}/terms`} data-testid="signup-terms-link">Terms of Service</Link> and{' '}
              <Link href={`${basePath}/privacy`} data-testid="signup-privacy-link">Privacy Policy</Link>
            </span>
          </label>
          <TextCaptcha captcha={captcha} />
          <AuthToast message={message} testId="signup-message" />
          <button className="auth-submit" data-testid="button-signup" disabled={loading || captcha.isBusy || !captcha.isReady || captcha.code.length !== 5 || !acceptedLegal} type="submit">
            {loading ? 'Creating account…' : 'Create account'}
          </button>
        </form>
      ) : (
        <form className="auth-form" onSubmit={submitVerification}>
          <label className="auth-field">
            <span>Email verification code</span>
            <input
              autoComplete="one-time-code"
              autoFocus
              data-testid="input-signup-code"
              inputMode="numeric"
              onChange={(event) => setCode(event.target.value)}
              placeholder="Enter your code"
              required
              value={code}
            />
          </label>
          <AuthToast message={message} />
          <button className="auth-submit" data-testid="button-verify-signup" disabled={loading} type="submit">
            {loading ? 'Verifying…' : 'Verify email'}
          </button>
          <button
            className="auth-secondary-action"
            disabled={loading}
            onClick={async () => {
              const { error } = await signUp.verifications.sendEmailCode();
              setMessage(error ? error.message : 'A new code was sent.');
            }}
            type="button"
          >
            Send a new code
          </button>
        </form>
      )}

      <p className="auth-switch">
        Already have an account? <Link href={`${basePath}/sign-in`} data-testid="link-signin">Sign in</Link>
      </p>
    </section>
  );
}

export function CustomForgotPasswordPage() {
  const { signIn, fetchStatus } = useSignIn();
  const captcha = useTextCaptcha();
  const [, setLocation] = useLocation();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [step, setStep] = useState<'email' | 'code' | 'password'>('email');
  const [message, setMessage] = useState('');
  const loading = fetchStatus === 'fetching';

  const requestCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage('');
    if (!(await captcha.verify())) return;
    try {
      const { error: createError } = await signIn.create({ identifier: email.trim() });
      if (createError) {
        setMessage(createError.message);
        return;
      }
      const { error } = await signIn.resetPasswordEmailCode.sendCode();
      if (error) {
        setMessage(error.message);
        return;
      }
      setStep('code');
    } catch (error) {
      setMessage(getMessage(error));
    }
  };

  const verifyCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage('');
    try {
      const { error } = await signIn.resetPasswordEmailCode.verifyCode({ code: code.trim() });
      if (error) {
        setMessage(error.message);
        return;
      }
      setStep('password');
    } catch (error) {
      setMessage(getMessage(error));
    }
  };

  const updatePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage('');
    if (password !== confirmPassword) {
      setMessage('The passwords do not match.');
      return;
    }
    if (password.length < 15) {
      setMessage('Use a password with at least 15 characters.');
      return;
    }
    try {
      const { error } = await signIn.resetPasswordEmailCode.submitPassword({ password });
      if (error) {
        setMessage(error.message);
        return;
      }
      if (signIn.status === 'complete') {
        const { error: finalizeError } = await signIn.finalize();
        if (finalizeError) {
          setMessage(finalizeError.message);
          return;
        }
        setLocation('/account');
      }
    } catch (error) {
      setMessage(getMessage(error));
    }
  };

  return (
    <section className="auth-form-wrap">
      <header className="auth-copy">
        <h1>
          {step === 'email' && 'Forgot your password?'}
          {step === 'code' && 'Check your email'}
          {step === 'password' && 'Choose a new password'}
        </h1>
        <p>
          {step === 'email' && 'Enter your email and we’ll send you a reset code.'}
          {step === 'code' && `Enter the reset code sent to ${email}.`}
          {step === 'password' && 'Create a new password for your account.'}
        </p>
      </header>

      {step === 'email' && (
        <form className="auth-form" onSubmit={requestCode}>
          <label className="auth-field">
            <span>Email address</span>
            <input
              autoComplete="email"
              autoFocus
              data-testid="input-reset-email"
              onChange={(event) => setEmail(event.target.value)}
              placeholder="Enter your email address"
              required
              type="email"
              value={email}
            />
          </label>
          <TextCaptcha captcha={captcha} />
          <AuthToast message={message} testId="reset-error" />
          <button className="auth-submit" data-testid="button-send-reset-code" disabled={loading || captcha.isBusy || !captcha.isReady || captcha.code.length !== 5} type="submit">
            {loading ? 'Sending…' : 'Send reset code'}
          </button>
        </form>
      )}

      {step === 'code' && (
        <form className="auth-form" onSubmit={verifyCode}>
          <label className="auth-field">
            <span>Reset code</span>
            <input
              autoComplete="one-time-code"
              autoFocus
              data-testid="input-reset-code"
              inputMode="numeric"
              onChange={(event) => setCode(event.target.value)}
              placeholder="Enter your reset code"
              required
              value={code}
            />
          </label>
          <AuthToast message={message} />
          <button className="auth-submit" data-testid="button-verify-reset-code" disabled={loading} type="submit">
            {loading ? 'Verifying…' : 'Verify code'}
          </button>
          <button
            className="auth-secondary-action"
            disabled={loading}
            onClick={async () => {
              const { error } = await signIn.resetPasswordEmailCode.sendCode();
              setMessage(error ? error.message : 'A new reset code was sent.');
            }}
            type="button"
          >
            Send a new code
          </button>
        </form>
      )}

      {step === 'password' && (
        <form className="auth-form" onSubmit={updatePassword}>
          <label className="auth-field">
            <span>New password</span>
            <input
              autoComplete="new-password"
              autoFocus
              data-testid="input-reset-new-password"
              minLength={15}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter a new password"
              required
              type="password"
              value={password}
            />
            <p className="auth-hint">Use at least 15 characters.</p>
          </label>
          <label className="auth-field">
            <span>Confirm new password</span>
            <input
              autoComplete="new-password"
              data-testid="input-reset-confirm-password"
              minLength={15}
              onChange={(event) => setConfirmPassword(event.target.value)}
              placeholder="Confirm your new password"
              required
              type="password"
              value={confirmPassword}
            />
          </label>
          <AuthToast message={message} />
          <button className="auth-submit" data-testid="button-save-new-password" disabled={loading} type="submit">
            {loading ? 'Updating…' : 'Update password'}
          </button>
        </form>
      )}

      <p className="auth-switch">
        Remember your password? <Link href={`${basePath}/sign-in`} data-testid="link-reset-signin">Back to sign in</Link>
      </p>
    </section>
  );
}
