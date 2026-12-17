import { type FormEvent, useState } from 'react';
import { useAuth } from '@clerk/react';
import { AlertCircle, CheckCircle2, Gift, Loader2 } from 'lucide-react';

const apiBase = `${import.meta.env.BASE_URL}api`;

export function RedeemCodePage({ onBalanceUpdated }: { onBalanceUpdated?: () => void }) {
  const { getToken } = useAuth();
  const [code, setCode] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState<{ code: string; amountUsd: number } | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = code.trim().toUpperCase();
    if (!trimmed || isSubmitting) return;

    setIsSubmitting(true);
    setError('');
    setSuccess(null);

    try {
      const token = await getToken();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch(`${apiBase}/redeem`, {
        method: 'POST',
        headers,
        credentials: 'same-origin',
        body: JSON.stringify({ code: trimmed }),
      });

      const data = (await res.json()) as {
        redeemed?: boolean;
        code?: string;
        amountUsd?: number;
        error?: string;
      };

      if (!res.ok || !data.redeemed) {
        setError(data.error || 'Could not redeem that code.');
        return;
      }

      setSuccess({
        code: data.code || trimmed,
        amountUsd: typeof data.amountUsd === 'number' ? data.amountUsd : 0,
      });
      setCode('');
      onBalanceUpdated?.();
    } catch {
      setError('Network error while redeeming code. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="loofy-redeem" data-testid="account-redeem-page">
      <style>{`
        .loofy-redeem {
          --red-ink: #f0f1ee;
          --red-muted: #9a9f9c;
          --red-dim: #777e7a;
          --red-line: #282c2e;
          --red-panel: #131517;
          --red-field: #191c1e;
          width: 100%;
          color: var(--red-ink);
        }
        .loofy-redeem * { box-sizing: border-box; }
        .redeem-heading { margin: 0 0 22px; }
        .redeem-title {
          margin: 0;
          color: var(--red-ink);
          font-family: 'Manrope', sans-serif;
          font-size: 28px;
          font-weight: 750;
          letter-spacing: -.045em;
          line-height: 1.2;
        }
        .redeem-subtitle {
          margin: 5px 0 0;
          color: var(--red-muted);
          font-size: 14px;
          line-height: 1.45;
        }
        .redeem-card {
          width: 100%;
          border: 1px solid var(--red-line);
          border-radius: 12px;
          background: var(--red-panel);
          padding: 22px 24px 24px;
        }
        .redeem-card-title {
          display: flex;
          align-items: center;
          gap: 9px;
          margin: 0;
          color: var(--red-ink);
          font-size: 16px;
          font-weight: 700;
          line-height: 1.3;
        }
        .redeem-card-title svg { color: var(--red-ink); flex: 0 0 auto; }
        .redeem-card-copy {
          margin: 8px 0 0;
          color: var(--red-muted);
          font-size: 13px;
          line-height: 1.5;
        }
        .redeem-form { margin-top: 20px; }
        .redeem-label {
          display: block;
          margin-bottom: 8px;
          color: var(--red-ink);
          font-size: 13px;
          font-weight: 650;
        }
        .redeem-input {
          display: block;
          width: min(360px, 100%);
          min-height: 40px;
          border: 1px solid var(--red-line);
          border-radius: 8px;
          background: var(--red-field);
          padding: 0 13px;
          color: var(--red-ink);
          font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 13px;
          letter-spacing: .04em;
          outline: none;
          transition: border-color .15s ease;
        }
        .redeem-input::placeholder {
          color: var(--red-dim);
          letter-spacing: .04em;
        }
        .redeem-input:focus { border-color: #52595d; }
        .redeem-helper {
          margin: 8px 0 0;
          color: var(--red-dim);
          font-size: 12px;
          line-height: 1.45;
        }
        .redeem-feedback {
          display: flex;
          align-items: center;
          gap: 8px;
          width: min(460px, 100%);
          margin-top: 14px;
          border-radius: 8px;
          padding: 10px 12px;
          font-size: 12px;
          line-height: 1.45;
        }
        .redeem-feedback svg { flex: 0 0 auto; }
        .redeem-feedback.is-error {
          border: 1px solid rgba(239, 68, 68, .35);
          background: rgba(239, 68, 68, .1);
          color: #fca5a5;
        }
        .redeem-feedback.is-success {
          border: 1px solid rgba(34, 197, 94, .35);
          background: rgba(34, 197, 94, .12);
          color: #86efac;
        }
        .redeem-button {
          display: inline-flex;
          min-height: 38px;
          align-items: center;
          justify-content: center;
          gap: 8px;
          margin-top: 16px;
          border: 1px solid #e6e7e5;
          border-radius: 8px;
          background: #f0f1ef;
          padding: 0 16px;
          color: #161819;
          font: inherit;
          font-size: 13px;
          font-weight: 700;
          cursor: pointer;
          transition: background-color .15s ease, opacity .15s ease;
        }
        .redeem-button:hover:not(:disabled) { background: #ffffff; }
        .redeem-button:disabled {
          opacity: .55;
          cursor: not-allowed;
        }
        .redeem-spin { animation: redeem-spin .9s linear infinite; }
        @keyframes redeem-spin { to { transform: rotate(360deg); } }

        .account-light .loofy-redeem {
          --red-ink: #1e2421;
          --red-muted: #4c5751;
          --red-dim: #626c66;
          --red-line: #d6dcd8;
          --red-panel: #fbfcfa;
          --red-field: #f1f4f2;
        }
        .account-light .redeem-button {
          border-color: #1f2522;
          background: #1f2522;
          color: #ffffff;
        }
        .account-light .redeem-button:hover:not(:disabled) { background: #313935; }
        .account-light .redeem-feedback.is-error {
          background: #fef2f2;
          color: #b91c1c;
        }
        .account-light .redeem-feedback.is-success {
          background: #f0fdf4;
          color: #166534;
        }

        @media (max-width: 540px) {
          .redeem-title { font-size: 25px; }
          .redeem-card { padding: 17px 16px 19px; }
        }
      `}</style>

      <header className="redeem-heading">
        <h1 className="redeem-title" data-testid="text-redeem-title">Redeem Code</h1>
        <p className="redeem-subtitle">Redeem a one-time code to credit your balance</p>
      </header>

      <section className="redeem-card" aria-labelledby="redeem-card-title" data-testid="panel-redeem-code">
        <h2 className="redeem-card-title" id="redeem-card-title">
          <Gift size={18} strokeWidth={1.9} aria-hidden="true" />
          Redeem Code
        </h2>
        <p className="redeem-card-copy">
          Enter a one-time redeem code from a drop or promotion. The first person to redeem a code receives the full amount to their balance.
        </p>

        <form className="redeem-form" onSubmit={(e) => void handleSubmit(e)}>
          <label className="redeem-label" htmlFor="redeem-code-input">Code</label>
          <input
            id="redeem-code-input"
            type="text"
            className="redeem-input"
            placeholder="E.G. A1B2C3D4E5F6"
            value={code}
            onChange={(e) => {
              setCode(e.target.value.toUpperCase());
              if (error) setError('');
            }}
            autoComplete="off"
            spellCheck={false}
            data-testid="input-redeem-code"
          />
          <p className="redeem-helper">Codes are case-insensitive. Each code can only be used once.</p>

          {error && (
            <div className="redeem-feedback is-error" role="alert" data-testid="redeem-error">
              <AlertCircle size={15} aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="redeem-feedback is-success" role="status" data-testid="redeem-success">
              <CheckCircle2 size={15} aria-hidden="true" />
              <span>Code {success.code} redeemed! ${success.amountUsd.toFixed(2)} credited to your balance.</span>
            </div>
          )}

          <button
            type="submit"
            className="redeem-button"
            disabled={!code.trim() || isSubmitting}
            data-testid="button-redeem-submit"
          >
            {isSubmitting ? (
              <>
                <Loader2 size={15} className="redeem-spin" aria-hidden="true" />
                Redeeming...
              </>
            ) : (
              <>
                <Gift size={15} aria-hidden="true" />
                Redeem
              </>
            )}
          </button>
        </form>
      </section>
    </div>
  );
}
