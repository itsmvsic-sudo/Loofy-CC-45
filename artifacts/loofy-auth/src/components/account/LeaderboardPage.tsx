import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@clerk/react';
import { Link } from 'wouter';
import { Crown, RefreshCw, Trophy } from 'lucide-react';

type LeaderboardTier = {
  label: string;
  value: number;
};

type LeaderboardEntry = {
  rank: number;
  user: string;
  weeklyDepositsUsd: number;
  dailyCredits: number;
  isVip: boolean;
  isCurrentUser: boolean;
};

type LeaderboardResponse = {
  weekStart: string;
  weekEnd: string;
  tiers: LeaderboardTier[];
  entries: LeaderboardEntry[];
};

const apiBase = `${import.meta.env.BASE_URL}api`;

const DEFAULT_TIERS: LeaderboardTier[] = [
  { label: '1st · free credits / day', value: 12 },
  { label: '2nd · free credits / day', value: 10 },
  { label: '3rd · free credits / day', value: 8 },
  { label: '4–10 · free credits / day', value: 5 },
  { label: 'Other VIP · free credits / day', value: 3 },
  { label: 'Normal · free credits / day', value: 1 },
];

export function LeaderboardPage() {
  const { getToken } = useAuth();
  const [data, setData] = useState<LeaderboardResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const loadLeaderboard = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const token = await getToken();
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(`${apiBase}/leaderboard`, {
        headers,
        credentials: 'same-origin',
      });
      const json = (await res.json()) as LeaderboardResponse & { error?: string };
      if (!res.ok || !Array.isArray(json.entries)) {
        setError(json.error || 'Could not load weekly leaderboard.');
        return;
      }
      setData(json);
    } catch {
      setError('Could not load weekly leaderboard.');
    } finally {
      setIsLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    void loadLeaderboard();
  }, [loadLeaderboard]);

  const tiers = data?.tiers ?? DEFAULT_TIERS;
  const entries = data?.entries ?? [];

  return (
    <div className="loofy-leaderboard" data-testid="account-leaderboard-page">
      <style>{`
        .loofy-leaderboard {
          --lb-ink: #f0f1ee;
          --lb-muted: #9a9f9c;
          --lb-dim: #737a76;
          --lb-line: #282c2e;
          --lb-panel: #131517;
          --lb-panel-hi: #191c1e;
          width: 100%;
          color: var(--lb-ink);
        }
        .loofy-leaderboard * { box-sizing: border-box; }
        .lb-heading { margin: 0 0 18px; }
        .lb-title {
          margin: 0;
          color: var(--lb-ink);
          font-family: 'Manrope', sans-serif;
          font-size: 28px;
          font-weight: 750;
          letter-spacing: -.045em;
          line-height: 1.2;
        }
        .lb-subtitle {
          margin: 5px 0 0;
          color: var(--lb-muted);
          font-size: 14px;
          line-height: 1.45;
        }
        .lb-toolbar {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 14px;
        }
        .lb-range {
          color: var(--lb-muted);
          font-size: 12px;
          font-weight: 600;
          font-variant-numeric: tabular-nums;
        }
        .lb-toolbar-actions {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .lb-toolbar-btn {
          display: inline-flex;
          min-height: 32px;
          align-items: center;
          gap: 7px;
          border: 1px solid var(--lb-line);
          border-radius: 7px;
          background: var(--lb-panel-hi);
          padding: 0 12px;
          color: var(--lb-ink);
          font: inherit;
          font-size: 12px;
          font-weight: 650;
          cursor: pointer;
          transition: border-color .15s ease, background-color .15s ease;
        }
        .lb-toolbar-btn:hover:not(:disabled) {
          border-color: #464c50;
          background: #222629;
        }
        .lb-toolbar-btn:disabled {
          color: var(--lb-muted);
          cursor: not-allowed;
          opacity: .72;
        }
        .lb-spin { animation: lb-spin .9s linear infinite; }
        @keyframes lb-spin { to { transform: rotate(360deg); } }
        .lb-tiers {
          display: grid;
          grid-template-columns: repeat(6, minmax(0, 1fr));
          gap: 10px;
          margin-bottom: 16px;
        }
        .lb-tier-card {
          border: 1px solid var(--lb-line);
          border-radius: 10px;
          background: var(--lb-panel);
          padding: 15px 16px;
          min-width: 0;
        }
        .lb-tier-label {
          margin: 0;
          color: var(--lb-muted);
          font-size: 11px;
          font-weight: 600;
          line-height: 1.35;
        }
        .lb-tier-value {
          margin: 8px 0 0;
          color: var(--lb-ink);
          font-family: 'Manrope', sans-serif;
          font-size: 20px;
          font-weight: 750;
          line-height: 1.1;
        }
        .lb-table-card {
          border: 1px solid var(--lb-line);
          border-radius: 12px;
          background: var(--lb-panel);
          padding: 20px 22px 16px;
        }
        .lb-table-title {
          display: flex;
          align-items: center;
          gap: 9px;
          margin: 0;
          color: var(--lb-ink);
          font-size: 15px;
          font-weight: 700;
        }
        .lb-table-sub {
          margin: 5px 0 16px;
          color: var(--lb-muted);
          font-size: 12px;
        }
        .lb-table-wrap {
          width: 100%;
          overflow-x: auto;
        }
        .lb-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 13px;
        }
        .lb-table th {
          padding: 10px 10px 11px;
          border-bottom: 1px solid var(--lb-line);
          color: var(--lb-muted);
          font-size: 12px;
          font-weight: 650;
          text-align: left;
          white-space: nowrap;
        }
        .lb-table td {
          padding: 12px 10px;
          border-bottom: 1px solid rgba(255, 255, 255, .055);
          color: var(--lb-ink);
          font-variant-numeric: tabular-nums;
          white-space: nowrap;
        }
        .lb-table tbody tr:last-child td { border-bottom: 0; }
        .lb-table tbody tr.is-me { background: rgba(131, 226, 194, .06); }
        .lb-rank { font-weight: 700; }
        .lb-amount { font-weight: 650; }
        .lb-vip-pill {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          border: 1px solid #e6e7e5;
          border-radius: 999px;
          background: #f0f1ef;
          padding: 3px 10px;
          color: #161819;
          font-size: 11px;
          font-weight: 750;
        }
        .lb-non-vip {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-width: 24px;
          border: 1px solid var(--lb-line);
          border-radius: 999px;
          padding: 2px 8px;
          color: var(--lb-muted);
          font-size: 11px;
        }
        .lb-empty {
          padding: 28px 12px;
          color: var(--lb-muted);
          font-size: 13px;
          text-align: center;
        }
        .lb-error {
          padding: 16px 12px;
          color: #fca5a5;
          font-size: 13px;
          text-align: center;
        }

        .account-light .loofy-leaderboard {
          --lb-ink: #1e2421;
          --lb-muted: #4c5751;
          --lb-dim: #66706a;
          --lb-line: #d6dcd8;
          --lb-panel: #fbfcfa;
          --lb-panel-hi: #f1f4f2;
        }
        .account-light .lb-toolbar-btn:hover:not(:disabled) {
          border-color: #b7c2bc;
          background: #e7ede9;
        }
        .account-light .lb-table td { border-bottom-color: rgba(29, 60, 44, .08); }
        .account-light .lb-vip-pill {
          border-color: #1f2522;
          background: #1f2522;
          color: #ffffff;
        }
        .account-light .lb-error { color: #b91c1c; }

        @media (max-width: 1180px) {
          .lb-tiers { grid-template-columns: repeat(3, minmax(0, 1fr)); }
        }
        @media (max-width: 640px) {
          .lb-title { font-size: 25px; }
          .lb-tiers { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .lb-table-card { padding: 16px 14px; }
        }
      `}</style>

      <header className="lb-heading">
        <h1 className="lb-title" data-testid="text-leaderboard-title">Weekly Leaderboard</h1>
        <p className="lb-subtitle">Deposit rankings · Monday 00:00 UTC → next Monday (UTC)</p>
      </header>

      <div className="lb-toolbar">
        <span className="lb-range" data-testid="text-leaderboard-range">
          {data ? `${data.weekStart} → ${data.weekEnd} UTC` : 'Current UTC week'}
        </span>
        <div className="lb-toolbar-actions">
          <Link
            href="/account/vip"
            className="lb-toolbar-btn"
            style={{ textDecoration: 'none' }}
            data-testid="button-vip-hub"
          >
            VIP hub
          </Link>
          <button
            type="button"
            className="lb-toolbar-btn"
            disabled={isLoading}
            onClick={() => void loadLeaderboard()}
            data-testid="button-refresh-leaderboard"
          >
            <RefreshCw size={13} className={isLoading ? 'lb-spin' : undefined} aria-hidden="true" />
            Refresh
          </button>
        </div>
      </div>

      <section className="lb-tiers" aria-label="Weekly reward tiers" data-testid="list-leaderboard-tiers">
        {tiers.map((tier) => (
          <article className="lb-tier-card" key={tier.label}>
            <p className="lb-tier-label">{tier.label}</p>
            <p className="lb-tier-value">{tier.value}</p>
          </article>
        ))}
      </section>

      <section className="lb-table-card" aria-labelledby="lb-table-title" data-testid="panel-leaderboard-table">
        <h2 className="lb-table-title" id="lb-table-title">
          <Trophy size={17} strokeWidth={1.9} aria-hidden="true" />
          Top depositors this week
        </h2>
        <p className="lb-table-sub">Emails are masked on the public leaderboard</p>

        {error ? (
          <div className="lb-error" role="alert">{error}</div>
        ) : (
          <div className="lb-table-wrap">
            <table className="lb-table">
              <thead>
                <tr>
                  <th>Rank</th>
                  <th>User</th>
                  <th>Weekly deposits</th>
                  <th>Daily credits</th>
                  <th>VIP</th>
                </tr>
              </thead>
              <tbody>
                {isLoading && entries.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="lb-empty">Loading weekly rankings...</td>
                  </tr>
                ) : entries.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="lb-empty" data-testid="leaderboard-empty">
                      No confirmed deposits yet this week.
                    </td>
                  </tr>
                ) : (
                  entries.map((entry) => (
                    <tr
                      key={entry.rank}
                      className={entry.isCurrentUser ? 'is-me' : undefined}
                      data-testid={`leaderboard-row-${entry.rank}`}
                    >
                      <td className="lb-rank">#{entry.rank}</td>
                      <td>{entry.user}</td>
                      <td className="lb-amount">${entry.weeklyDepositsUsd.toFixed(2)}</td>
                      <td>{entry.dailyCredits}</td>
                      <td>
                        {entry.isVip ? (
                          <span className="lb-vip-pill">
                            <Crown size={11} aria-hidden="true" />
                            VIP
                          </span>
                        ) : (
                          <span className="lb-non-vip">—</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
