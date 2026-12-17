import { useEffect, useState } from 'react';
import { useAuth } from '@clerk/react';
import {
  Check,
  CheckCircle2,
  CircleDollarSign,
  Copy,
  Gift,
  TrendingUp,
  Users,
} from 'lucide-react';

type ReferralStats = {
  totalReferrals: number;
  paidReferrals: number;
  pendingReferrals: number;
  totalRewardsUsd: number;
  totalDepositsUsd: number;
};

type ReferralData = {
  code: string;
  rewardRatePercent: number;
  minDepositUsd: number;
  stats: ReferralStats;
};

const apiBase = `${import.meta.env.BASE_URL}api`;
const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');

export function ReferralPage() {
  const { getToken } = useAuth();
  const [data, setData] = useState<ReferralData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [copiedField, setCopiedField] = useState<'url' | 'code' | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setIsLoading(true);
      setError('');
      try {
        const token = await getToken();
        const headers: Record<string, string> = {};
        if (token) headers.Authorization = `Bearer ${token}`;
        const res = await fetch(`${apiBase}/referrals/me`, {
          headers,
          credentials: 'same-origin',
        });
        const json = (await res.json()) as ReferralData & { error?: string };
        if (!active) return;
        if (!res.ok || !json.code) {
          setError(json.error || 'Could not load referral details.');
          return;
        }
        setData(json);
      } catch {
        if (active) setError('Could not load referral details.');
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [getToken]);

  const referralUrl = data
    ? `${window.location.origin}${basePath}/sign-up?ref=${encodeURIComponent(data.code)}`
    : '';
  const rewardRate = data?.rewardRatePercent ?? 5;
  const minDeposit = data?.minDepositUsd ?? 100;
  const stats = data?.stats;

  const handleCopy = async (field: 'url' | 'code', value: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      window.setTimeout(() => {
        setCopiedField((cur) => (cur === field ? null : cur));
      }, 1800);
    } catch {
      // Ignore clipboard failures in restricted contexts.
    }
  };

  const referralMetrics = [
    {
      label: 'Total Referrals',
      icon: Users,
      value: stats ? String(stats.totalReferrals) : '—',
      detail: stats ? `${stats.paidReferrals} paid, ${stats.pendingReferrals} pending` : 'Loading...',
    },
    {
      label: 'Total Rewards',
      icon: CircleDollarSign,
      value: stats ? `$${stats.totalRewardsUsd.toFixed(2)}` : '—',
      detail: 'Lifetime earnings',
    },
    {
      label: 'Total Deposits',
      icon: TrendingUp,
      value: stats ? `$${stats.totalDepositsUsd.toFixed(2)}` : '—',
      detail: 'From referred users',
    },
    {
      label: 'Paid Referrals',
      icon: CheckCircle2,
      value: stats ? String(stats.paidReferrals) : '—',
      detail: 'With qualifying deposits',
    },
  ];

  const referralSteps = [
    {
      title: 'Share Your Referral Link',
      detail: 'Copy and share your unique referral link with friends, family, or on social media.',
    },
    {
      title: 'They Register & Deposit',
      detail: `When someone uses your link to register and makes a deposit of $${minDeposit} or more, they become your referral.`,
    },
    {
      title: 'You Earn Rewards',
      detail: `Once their deposit is confirmed, you automatically receive ${rewardRate}% of their deposit amount added to your account balance.`,
    },
  ];

  return (
    <div className="loofy-referral" data-testid="account-referral-page">
      <style>{`
        .loofy-referral {
          --ref-ink: #e8e9e5;
          --ref-muted: #9a9f9c;
          --ref-dim: #777e7a;
          --ref-line: #292d2f;
          --ref-panel: #141618;
          --ref-panel-raised: #191c1e;
          --ref-accent: #83e2c2;
          width: 100%;
          color: var(--ref-ink);
        }
        .loofy-referral * { box-sizing: border-box; }
        .referral-heading { margin: 0 0 19px; }
        .referral-title {
          margin: 0;
          color: var(--ref-ink);
          font-family: 'Manrope', sans-serif;
          font-size: 28px;
          font-weight: 750;
          letter-spacing: -.045em;
          line-height: 1.2;
        }
        .referral-subtitle { margin: 5px 0 0; color: var(--ref-muted); font-size: 14px; line-height: 1.45; }
        .referral-banner,
        .referral-link-panel,
        .referral-metric,
        .referral-process {
          border: 1px solid var(--ref-line);
          border-radius: 10px;
          background: var(--ref-panel);
        }
        .referral-banner {
          display: flex;
          align-items: center;
          gap: 13px;
          padding: 17px 19px;
        }
        .referral-icon {
          display: grid;
          width: 38px;
          height: 38px;
          flex: 0 0 auto;
          place-items: center;
          border: 1px solid var(--ref-line);
          border-radius: 9px;
          background: var(--ref-panel-raised);
          color: var(--ref-muted);
        }
        .referral-banner-copy { min-width: 0; flex: 1; }
        .referral-section-title {
          display: flex;
          align-items: center;
          gap: 9px;
          margin: 0;
          color: var(--ref-ink);
          font-size: 14px;
          font-weight: 700;
          line-height: 1.35;
        }
        .referral-section-title svg { color: var(--ref-muted); }
        .referral-banner-copy p {
          margin: 5px 0 0;
          color: var(--ref-muted);
          font-size: 12px;
          line-height: 1.5;
        }
        .referral-link-panel { margin-top: 14px; padding: 17px 19px; }
        .referral-link-copy { margin: 5px 0 14px; color: var(--ref-muted); font-size: 12px; line-height: 1.5; }
        .referral-field + .referral-field { margin-top: 11px; }
        .referral-field-label {
          display: block;
          margin-bottom: 5px;
          color: var(--ref-ink);
          font-size: 11px;
          font-weight: 650;
        }
        .referral-field-row { display: flex; align-items: center; gap: 8px; }
        .referral-field-input {
          width: 100%;
          min-width: 0;
          height: 38px;
          border: 1px solid var(--ref-line);
          border-radius: 6px;
          background: var(--ref-panel-raised);
          padding: 0 12px;
          color: var(--ref-ink);
          font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 12px;
          outline: none;
        }
        .referral-copy-button {
          display: grid;
          width: 38px;
          height: 38px;
          flex: 0 0 auto;
          place-items: center;
          border: 1px solid var(--ref-line);
          border-radius: 6px;
          background: var(--ref-panel-raised);
          color: var(--ref-ink);
          cursor: pointer;
          transition: border-color .15s ease, background-color .15s ease;
        }
        .referral-copy-button:hover:not(:disabled) {
          border-color: #464c50;
          background: #222629;
        }
        .referral-copy-button:disabled {
          color: var(--ref-dim);
          cursor: not-allowed;
          opacity: .55;
        }
        .referral-error {
          margin: 12px 0 0;
          color: #fca5a5;
          font-size: 12px;
        }
        .referral-metrics {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 11px;
          margin-top: 14px;
        }
        .referral-metric {
          display: flex;
          min-width: 0;
          min-height: 99px;
          align-items: flex-start;
          justify-content: space-between;
          gap: 9px;
          padding: 15px;
        }
        .referral-metric-copy { min-width: 0; }
        .referral-metric-label {
          margin: 0;
          color: var(--ref-muted);
          font-size: 10px;
          font-weight: 650;
          letter-spacing: .05em;
          text-transform: uppercase;
        }
        .referral-metric-value {
          margin: 7px 0 0;
          color: var(--ref-ink);
          font-family: 'Manrope', sans-serif;
          font-size: 21px;
          font-weight: 750;
          line-height: 1;
        }
        .referral-metric-detail { margin: 6px 0 0; color: var(--ref-dim); font-size: 10px; line-height: 1.4; }
        .referral-metric .referral-icon { width: 31px; height: 31px; border-radius: 8px; }
        .referral-process { margin-top: 14px; padding: 17px 19px; }
        .referral-steps { display: grid; gap: 14px; margin: 16px 0 0; padding: 0; list-style: none; }
        .referral-step { display: flex; align-items: flex-start; gap: 12px; }
        .referral-step-number {
          display: grid;
          width: 26px;
          height: 26px;
          flex: 0 0 auto;
          place-items: center;
          border: 1px solid var(--ref-line);
          border-radius: 50%;
          background: var(--ref-panel-raised);
          color: var(--ref-muted);
          font-size: 11px;
          font-weight: 700;
        }
        .referral-step-copy h3 { margin: 1px 0 0; color: var(--ref-ink); font-size: 13px; font-weight: 700; }
        .referral-step-copy p { margin: 4px 0 0; color: var(--ref-muted); font-size: 12px; line-height: 1.45; }
        .account-light .loofy-referral {
          --ref-ink: #252b28;
          --ref-muted: #4e5953;
          --ref-dim: #58635d;
          --ref-line: #d9dfdb;
          --ref-panel: #fbfcfa;
          --ref-panel-raised: #f1f5f2;
          --ref-accent: #27785f;
        }
        .account-light .referral-copy-button:hover:not(:disabled) {
          border-color: #b7c2bc;
          background: #e7ede9;
        }
        .account-light .referral-error { color: #b91c1c; }
        @media (max-width: 1200px) {
          .referral-metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        }
        @media (max-width: 540px) {
          .referral-title { font-size: 25px; }
          .referral-banner { align-items: flex-start; gap: 10px; padding: 14px; }
          .referral-link-panel, .referral-process { padding: 14px; }
          .referral-metrics { grid-template-columns: 1fr; }
          .referral-metric { min-height: 82px; }
        }
      `}</style>

      <header className="referral-heading">
        <h1 className="referral-title" data-testid="text-referral-title">Referral Program</h1>
        <p className="referral-subtitle">Invite friends and earn rewards</p>
      </header>

      <section className="referral-banner" aria-labelledby="referral-program-title" data-testid="panel-referral-program">
        <span className="referral-icon"><Gift size={19} aria-hidden="true" /></span>
        <div className="referral-banner-copy">
          <h2 className="referral-section-title" id="referral-program-title">Referral Program</h2>
          <p>
            Invite friends to join and earn {rewardRate}% of their deposits. When someone you refer
            deposits ${minDeposit} or more, you&apos;ll automatically receive {rewardRate}% of their
            deposit amount added to your account balance.
          </p>
        </div>
      </section>

      <section className="referral-link-panel" aria-labelledby="referral-link-title" data-testid="panel-referral-link">
        <h2 className="referral-section-title" id="referral-link-title">Your Referral Link</h2>
        <p className="referral-link-copy">
          Share this link with your friends. When they register and make a deposit of ${minDeposit} or more, you&apos;ll earn {rewardRate}% of their deposit.
        </p>

        <div className="referral-field">
          <label className="referral-field-label" htmlFor="referral-url">Referral URL</label>
          <div className="referral-field-row">
            <input
              className="referral-field-input"
              id="referral-url"
              value={isLoading ? 'Loading...' : referralUrl}
              readOnly
              data-testid="input-referral-url"
            />
            <button
              className="referral-copy-button"
              type="button"
              disabled={!referralUrl}
              aria-label="Copy referral URL"
              onClick={() => void handleCopy('url', referralUrl)}
              data-testid="button-copy-referral-url"
            >
              {copiedField === 'url' ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
            </button>
          </div>
        </div>

        <div className="referral-field">
          <label className="referral-field-label" htmlFor="referral-code">Referral Code</label>
          <div className="referral-field-row">
            <input
              className="referral-field-input"
              id="referral-code"
              value={isLoading ? 'Loading...' : (data?.code ?? '')}
              readOnly
              data-testid="input-referral-code"
            />
            <button
              className="referral-copy-button"
              type="button"
              disabled={!data?.code}
              aria-label="Copy referral code"
              onClick={() => void handleCopy('code', data?.code ?? '')}
              data-testid="button-copy-referral-code"
            >
              {copiedField === 'code' ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
            </button>
          </div>
        </div>

        {error && <p className="referral-error" role="alert">{error}</p>}
      </section>

      <section className="referral-metrics" aria-label="Referral totals" data-testid="list-referral-metrics">
        {referralMetrics.map(({ label, icon: Icon, value, detail }) => (
          <article className="referral-metric" key={label} data-testid={`metric-referral-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}>
            <div className="referral-metric-copy">
              <p className="referral-metric-label">{label}</p>
              <p className="referral-metric-value">{value}</p>
              <p className="referral-metric-detail">{detail}</p>
            </div>
            <span className="referral-icon" aria-hidden="true"><Icon size={16} /></span>
          </article>
        ))}
      </section>

      <section className="referral-process" aria-labelledby="referral-steps-title" data-testid="panel-referral-steps">
        <h2 className="referral-section-title" id="referral-steps-title">How It Works</h2>
        <ol className="referral-steps">
          {referralSteps.map((step, index) => (
            <li className="referral-step" key={step.title}>
              <span className="referral-step-number" aria-hidden="true">{index + 1}</span>
              <div className="referral-step-copy">
                <h3>{step.title}</h3>
                <p>{step.detail}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
