import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@clerk/react';
import { Link } from 'wouter';
import {
  AlertCircle,
  CheckCircle2,
  Crown,
  Gift,
  Info,
  Loader2,
  RefreshCw,
  Trophy,
  Wallet,
} from 'lucide-react';

type VipClaimRow = {
  id: number;
  utcDay: string;
  quantity: number;
  tier: string;
  createdAt: string;
};

type VipStatusResponse = {
  utcDay: string;
  nextResetUtc: string;
  isVip: boolean;
  isNormalUnlocked: boolean;
  vipThresholdUsd: number;
  normalThresholdUsd: number;
  paidMonthUsd: number;
  paidWeekUsd: number;
  dailyAllowance: number;
  claimedToday: number;
  remainingToday: number;
  poolAllocated: number | null;
  poolRemaining: number | null;
  claims: VipClaimRow[];
};

const apiBase = `${import.meta.env.BASE_URL}api`;

export function VipPage() {
  const { getToken } = useAuth();
  const [status, setStatus] = useState<VipStatusResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [isClaiming, setIsClaiming] = useState(false);
  const [claimError, setClaimError] = useState('');
  const [claimSuccess, setClaimSuccess] = useState('');

  const loadStatus = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const token = await getToken();
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(`${apiBase}/vip/status`, {
        headers,
        credentials: 'same-origin',
      });
      const json = (await res.json()) as VipStatusResponse & { error?: string };
      if (!res.ok || typeof json.paidMonthUsd !== 'number') {
        setError(json.error || 'Could not load VIP status.');
        return;
      }
      setStatus(json);
    } catch {
      setError('Could not load VIP status.');
    } finally {
      setIsLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const paidMonth = status?.paidMonthUsd ?? 0;
  const paidWeek = status?.paidWeekUsd ?? 0;
  const vipTarget = status?.vipThresholdUsd ?? 500;
  const normalTarget = status?.normalThresholdUsd ?? 100;
  const isVip = status?.isVip ?? false;
  const isNormalUnlocked = status?.isNormalUnlocked ?? false;
  const isUnlocked = isVip || isNormalUnlocked;

  const vipPct = Math.min(100, Math.round((paidMonth / vipTarget) * 100));
  const normalPct = Math.min(100, Math.round((paidMonth / normalTarget) * 100));
  const neededForVip = Math.max(0, Math.round((vipTarget - paidMonth) * 100) / 100);

  const parsedQty = Math.floor(Number(quantity));
  const canClaim = Boolean(
    status &&
      isUnlocked &&
      status.remainingToday > 0 &&
      status.poolRemaining !== null &&
      status.poolRemaining > 0 &&
      Number.isFinite(parsedQty) &&
      parsedQty >= 1 &&
      parsedQty <= status.remainingToday &&
      !isClaiming,
  );

  const handleClaim = async () => {
    if (!canClaim) return;
    setIsClaiming(true);
    setClaimError('');
    setClaimSuccess('');
    try {
      const token = await getToken();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(`${apiBase}/vip/claim`, {
        method: 'POST',
        headers,
        credentials: 'same-origin',
        body: JSON.stringify({ quantity: parsedQty }),
      });
      const json = (await res.json()) as VipStatusResponse & { error?: string };
      if (!res.ok) {
        setClaimError(json.error || 'Could not process claim.');
        return;
      }
      setStatus(json);
      setClaimSuccess(`Claimed ${parsedQty} daily reward${parsedQty === 1 ? '' : 's'}!`);
    } catch {
      setClaimError('Network error while claiming.');
    } finally {
      setIsClaiming(false);
    }
  };

  return (
    <div className="loofy-vip" data-testid="account-vip-page">
      <style>{`
        .loofy-vip {
          --vip-ink: #f0f1ee;
          --vip-muted: #9a9f9c;
          --vip-dim: #757c78;
          --vip-line: #282c2e;
          --vip-panel: #131517;
          --vip-panel-hi: #191c1e;
          width: 100%;
          color: var(--vip-ink);
        }
        .loofy-vip * { box-sizing: border-box; }
        .vip-heading { margin: 0 0 18px; }
        .vip-title {
          margin: 0;
          color: var(--vip-ink);
          font-family: 'Manrope', sans-serif;
          font-size: 28px;
          font-weight: 750;
          letter-spacing: -.045em;
          line-height: 1.2;
        }
        .vip-subtitle {
          margin: 5px 0 0;
          color: var(--vip-muted);
          font-size: 14px;
          line-height: 1.45;
        }
        .vip-toolbar {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 14px;
        }
        .vip-status-left {
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .vip-badge {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          border: 1px solid var(--vip-line);
          border-radius: 999px;
          background: var(--vip-panel-hi);
          padding: 3px 10px;
          color: var(--vip-ink);
          font-size: 11px;
          font-weight: 700;
        }
        .vip-badge.is-vip {
          border-color: #e6e7e5;
          background: #f0f1ef;
          color: #161819;
        }
        .vip-utc-day {
          color: var(--vip-muted);
          font-size: 12px;
          font-variant-numeric: tabular-nums;
        }
        .vip-toolbar-actions {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .vip-toolbar-btn {
          display: inline-flex;
          min-height: 32px;
          align-items: center;
          gap: 7px;
          border: 1px solid var(--vip-line);
          border-radius: 7px;
          background: var(--vip-panel-hi);
          padding: 0 12px;
          color: var(--vip-ink);
          font: inherit;
          font-size: 12px;
          font-weight: 650;
          text-decoration: none;
          cursor: pointer;
          transition: border-color .15s ease, background-color .15s ease;
        }
        .vip-toolbar-btn:hover:not(:disabled) {
          border-color: #464c50;
          background: #222629;
        }
        .vip-toolbar-btn:disabled { opacity: .65; cursor: not-allowed; }
        .vip-spin { animation: vip-spin .9s linear infinite; }
        @keyframes vip-spin { to { transform: rotate(360deg); } }

        .vip-card {
          border: 1px solid var(--vip-line);
          border-radius: 12px;
          background: var(--vip-panel);
          padding: 18px 20px;
        }
        .vip-card + .vip-card,
        .vip-metrics,
        .vip-locked-card {
          margin-top: 14px;
        }
        .vip-progress-title {
          margin: 0;
          color: var(--vip-ink);
          font-size: 14px;
          font-weight: 700;
        }
        .vip-progress-sub {
          margin: 4px 0 0;
          color: var(--vip-muted);
          font-size: 12px;
          font-variant-numeric: tabular-nums;
        }
        .vip-progress-track {
          width: 100%;
          height: 6px;
          margin-top: 14px;
          border-radius: 999px;
          background: #23272a;
          overflow: hidden;
        }
        .vip-progress-fill {
          height: 100%;
          border-radius: 999px;
          background: #f0f1ef;
          transition: width .25s ease;
        }
        .vip-progress-foot {
          margin: 10px 0 0;
          color: var(--vip-muted);
          font-size: 11px;
          line-height: 1.55;
        }

        .vip-metrics {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 12px;
        }
        .vip-metric {
          border: 1px solid var(--vip-line);
          border-radius: 12px;
          background: var(--vip-panel);
          padding: 16px 18px;
          min-width: 0;
        }
        .vip-metric-label {
          margin: 0;
          color: var(--vip-muted);
          font-size: 12px;
          font-weight: 600;
        }
        .vip-metric-value {
          margin: 8px 0 0;
          color: var(--vip-ink);
          font-family: 'Manrope', sans-serif;
          font-size: 24px;
          font-weight: 750;
          letter-spacing: -.03em;
          line-height: 1.15;
          font-variant-numeric: tabular-nums;
        }
        .vip-metric-note {
          margin: 8px 0 0;
          color: var(--vip-dim);
          font-size: 11px;
          line-height: 1.45;
        }

        .vip-locked-card {
          border: 1px solid rgba(180, 115, 22, .42);
          border-radius: 12px;
          background: linear-gradient(90deg, rgba(120, 72, 12, .22), rgba(20, 22, 24, .92) 72%);
          padding: 18px 20px;
        }
        .vip-locked-title {
          display: flex;
          align-items: center;
          gap: 8px;
          margin: 0;
          color: var(--vip-ink);
          font-size: 14px;
          font-weight: 700;
        }
        .vip-locked-copy {
          margin: 6px 0 0;
          color: var(--vip-muted);
          font-size: 12px;
          line-height: 1.5;
        }
        .vip-deposit-cta {
          display: inline-flex;
          min-height: 36px;
          align-items: center;
          gap: 7px;
          margin-top: 14px;
          border: 1px solid #e6e7e5;
          border-radius: 7px;
          background: #f0f1ef;
          padding: 0 14px;
          color: #161819;
          font: inherit;
          font-size: 12px;
          font-weight: 700;
          text-decoration: none;
          cursor: pointer;
        }
        .vip-deposit-cta:hover { background: #ffffff; }

        .vip-section-title {
          display: flex;
          align-items: center;
          gap: 8px;
          margin: 0;
          color: var(--vip-ink);
          font-size: 15px;
          font-weight: 700;
        }
        .vip-section-sub {
          margin: 4px 0 0;
          color: var(--vip-muted);
          font-size: 12px;
        }
        .vip-notice-bar {
          display: flex;
          align-items: center;
          gap: 8px;
          margin-top: 14px;
          border: 1px solid rgba(180, 115, 22, .38);
          border-radius: 8px;
          background: rgba(120, 72, 12, .16);
          padding: 10px 12px;
          color: #fbbf24;
          font-size: 12px;
        }
        .vip-claim-controls {
          margin-top: 14px;
        }
        .vip-qty-label {
          display: block;
          margin-bottom: 6px;
          color: var(--vip-ink);
          font-size: 12px;
          font-weight: 650;
        }
        .vip-claim-row {
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .vip-qty-input {
          width: 78px;
          height: 36px;
          border: 1px solid var(--vip-line);
          border-radius: 7px;
          background: var(--vip-panel-hi);
          padding: 0 11px;
          color: var(--vip-ink);
          font: inherit;
          font-size: 13px;
          outline: none;
        }
        .vip-claim-btn {
          display: inline-flex;
          height: 36px;
          align-items: center;
          gap: 7px;
          border: 1px solid #e6e7e5;
          border-radius: 7px;
          background: #f0f1ef;
          padding: 0 14px;
          color: #161819;
          font: inherit;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
        }
        .vip-claim-btn:hover:not(:disabled) { background: #ffffff; }
        .vip-claim-btn:disabled {
          border-color: #363a3c;
          background: #5a5e60;
          color: #1d1f20;
          cursor: not-allowed;
          opacity: .75;
        }
        .vip-feedback {
          display: flex;
          align-items: center;
          gap: 7px;
          margin-top: 12px;
          font-size: 12px;
        }
        .vip-feedback.is-error { color: #fca5a5; }
        .vip-feedback.is-success { color: #86efac; }

        .vip-history-empty {
          padding: 28px 12px;
          color: var(--vip-muted);
          font-size: 13px;
          text-align: center;
        }
        .vip-history-list {
          margin-top: 14px;
          display: grid;
          gap: 8px;
        }
        .vip-history-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          border: 1px solid var(--vip-line);
          border-radius: 8px;
          background: var(--vip-panel-hi);
          padding: 10px 12px;
          font-size: 12px;
        }

        .account-light .loofy-vip {
          --vip-ink: #1e2421;
          --vip-muted: #4c5751;
          --vip-dim: #66706a;
          --vip-line: #d6dcd8;
          --vip-panel: #fbfcfa;
          --vip-panel-hi: #f1f4f2;
        }
        .account-light .vip-progress-track { background: #dce2de; }
        .account-light .vip-progress-fill,
        .account-light .vip-badge.is-vip,
        .account-light .vip-deposit-cta,
        .account-light .vip-claim-btn {
          background: #1f2522;
          border-color: #1f2522;
          color: #ffffff;
        }
        .account-light .vip-claim-btn:disabled {
          border-color: #cfd6d2;
          background: #dce2de;
          color: #6b7570;
        }
        .account-light .vip-locked-card {
          border-color: rgba(180, 115, 22, .35);
          background: linear-gradient(90deg, #fef3c7, #fbfcfa 75%);
        }
        .account-light .vip-notice-bar {
          background: #fef3c7;
          color: #92400e;
        }
        .account-light .vip-toolbar-btn:hover:not(:disabled) {
          border-color: #b7c2bc;
          background: #e7ede9;
        }

        @media (max-width: 1080px) {
          .vip-metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        }
        @media (max-width: 560px) {
          .vip-title { font-size: 25px; }
          .vip-metrics { grid-template-columns: 1fr; }
          .vip-card, .vip-locked-card { padding: 15px; }
        }
      `}</style>

      <header className="vip-heading">
        <h1 className="vip-title" data-testid="text-vip-title">VIP</h1>
        <p className="vip-subtitle">VIP status, free daily rewards, and privileges (UTC)</p>
      </header>

      <div className="vip-toolbar">
        <div className="vip-status-left">
          <span className={`vip-badge${isVip ? ' is-vip' : ''}`} data-testid="badge-vip-status">
            {isVip && <Crown size={11} aria-hidden="true" />}
            {isVip ? 'VIP' : 'Not VIP'}
          </span>
          <span className="vip-utc-day" data-testid="text-vip-utc-day">
            UTC day {status?.utcDay ?? '—'}
          </span>
        </div>
        <div className="vip-toolbar-actions">
          <Link href="/account/leaderboard" className="vip-toolbar-btn" data-testid="button-vip-leaderboard">
            <Trophy size={13} aria-hidden="true" />
            Leaderboard
          </Link>
          <button
            type="button"
            className="vip-toolbar-btn"
            disabled={isLoading}
            onClick={() => void loadStatus()}
            data-testid="button-vip-refresh"
          >
            <RefreshCw size={13} className={isLoading ? 'vip-spin' : undefined} aria-hidden="true" />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="vip-feedback is-error" role="alert">
          <AlertCircle size={15} aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <section className="vip-card" aria-label="VIP progress this month" data-testid="panel-vip-progress">
        <h2 className="vip-progress-title">VIP progress this month</h2>
        <p className="vip-progress-sub">
          ${paidMonth.toFixed(2)} / ${vipTarget.toFixed(2)} PAID deposits (UTC month)
        </p>
        <div className="vip-progress-track" role="progressbar" aria-valuenow={vipPct} aria-valuemin={0} aria-valuemax={100}>
          <div className="vip-progress-fill" style={{ width: `${vipPct}%` }} />
        </div>
        <div className="vip-progress-foot">
          <div>
            {isVip
              ? 'Auto VIP unlocked for this calendar month.'
              : `Need $${neededForVip.toFixed(2)} more PAID deposits for auto VIP.`}
          </div>
          <div>
            Daily pool (normal): ${paidMonth.toFixed(2)} / ${normalTarget.toFixed(2)} ({normalPct}%)
          </div>
        </div>
      </section>

      <section className="vip-metrics" aria-label="VIP deposit metrics" data-testid="list-vip-metrics">
        <article className="vip-metric">
          <p className="vip-metric-label">Paid deposits (month)</p>
          <p className="vip-metric-value" data-testid="metric-vip-month">${paidMonth.toFixed(2)}</p>
          <p className="vip-metric-note">
            VIP auto at ${vipTarget.toFixed(2)} · Normal pool at ${normalTarget.toFixed(2)}
          </p>
        </article>
        <article className="vip-metric">
          <p className="vip-metric-label">Paid deposits (week)</p>
          <p className="vip-metric-value" data-testid="metric-vip-week">${paidWeek.toFixed(2)}</p>
          <p className="vip-metric-note">Week resets Monday 00:00 UTC</p>
        </article>
        <article className="vip-metric">
          <p className="vip-metric-label">Daily free allowance</p>
          <p className="vip-metric-value" data-testid="metric-vip-allowance">{status?.dailyAllowance ?? 0}</p>
          <p className="vip-metric-note">
            Claimed {status?.claimedToday ?? 0} · Remaining {status?.remainingToday ?? 0}
          </p>
        </article>
        <article className="vip-metric">
          <p className="vip-metric-label">Today&apos;s pool left</p>
          <p className="vip-metric-value" data-testid="metric-vip-pool">
            {status?.poolRemaining !== null && status?.poolRemaining !== undefined
              ? status.poolRemaining
              : '—'}
          </p>
          <p className="vip-metric-note">
            {status?.poolAllocated
              ? `Allocated ${status.poolAllocated} today · Resets ${status.nextResetUtc}`
              : `No pool allocated today · Resets ${status?.nextResetUtc ?? '00:00:00 UTC'}`}
          </p>
        </article>
      </section>

      {!isUnlocked && (
        <section className="vip-locked-card" aria-label="Daily rewards locked" data-testid="panel-vip-locked">
          <h2 className="vip-locked-title">
            <Info size={15} aria-hidden="true" />
            Daily rewards locked
          </h2>
          <p className="vip-locked-copy">
            Deposit at least ${normalTarget.toFixed(2)} this calendar month (PAID) to unlock the normal daily pool, or ${vipTarget.toFixed(2)} for VIP.
          </p>
          <Link href="/account/deposit" className="vip-deposit-cta" data-testid="button-vip-deposit-now">
            <Wallet size={14} aria-hidden="true" />
            Deposit now
          </Link>
        </section>
      )}

      <section className="vip-card" aria-label="Claim daily rewards" data-testid="panel-vip-claim">
        <h2 className="vip-section-title">
          <Gift size={16} aria-hidden="true" />
          Claim daily rewards
        </h2>
        <p className="vip-section-sub">First come, first served from today&apos;s pool.</p>

        {!isUnlocked && (
          <div className="vip-notice-bar" role="status">
            <Info size={14} aria-hidden="true" />
            <span>
              Need VIP (${vipTarget}+ PAID deposits this month) or ${normalTarget}+ for normal daily pool.
            </span>
          </div>
        )}

        <div className="vip-claim-controls">
          <label className="vip-qty-label" htmlFor="vip-claim-qty">Quantity</label>
          <div className="vip-claim-row">
            <input
              id="vip-claim-qty"
              type="number"
              min={1}
              max={Math.max(1, status?.remainingToday ?? 1)}
              className="vip-qty-input"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              disabled={!isUnlocked || isClaiming}
              data-testid="input-vip-quantity"
            />
            <button
              type="button"
              className="vip-claim-btn"
              disabled={!canClaim}
              onClick={() => void handleClaim()}
              data-testid="button-vip-claim"
            >
              {isClaiming ? (
                <>
                  <Loader2 size={14} className="vip-spin" aria-hidden="true" />
                  Claiming...
                </>
              ) : (
                <>
                  <Gift size={14} aria-hidden="true" />
                  Claim rewards
                </>
              )}
            </button>
          </div>
        </div>

        {claimError && (
          <div className="vip-feedback is-error" role="alert">
            <AlertCircle size={14} aria-hidden="true" />
            <span>{claimError}</span>
          </div>
        )}
        {claimSuccess && (
          <div className="vip-feedback is-success" role="status">
            <CheckCircle2 size={14} aria-hidden="true" />
            <span>{claimSuccess}</span>
          </div>
        )}
      </section>

      <section className="vip-card" aria-label="Claim history" data-testid="panel-vip-history">
        <h2 className="vip-section-title">Claim history</h2>
        <p className="vip-section-sub">Your daily reward claims</p>

        {!status || status.claims.length === 0 ? (
          <div className="vip-history-empty" data-testid="vip-claims-empty">No claims yet</div>
        ) : (
          <div className="vip-history-list">
            {status.claims.map((c) => (
              <div className="vip-history-row" key={c.id}>
                <span>
                  {c.quantity} × {c.tier.toUpperCase()} reward ({c.utcDay})
                </span>
                <span>{new Date(c.createdAt).toLocaleString()}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
