import { useState } from 'react';
import { Link } from 'wouter';
import { useGetAccountAnnouncements } from '@workspace/api-client-react';
import {
  Activity,
  Bell,
  CircleDollarSign,
  Clock3,
  CreditCard,
  Crown,
  Headphones,
  Package,
  Plus,
  Wallet,
} from 'lucide-react';

export type DepositStats = {
  totalCount: number;
  paidCount: number;
  paidAmountUsd: number;
  pendingCount: number;
  pendingAmountUsd: number;
  averagePaidUsd: number;
  largestPaidUsd: number;
};

type HomeDashboardProps = {
  balanceUsd: number | null;
  depositStats: DepositStats | null;
};

type DashboardTab = 'Overview' | 'Purchases' | 'Deposits';

type Metric = {
  label: string;
  icon: typeof Package;
  value?: string;
  note?: string;
};

const tabs: DashboardTab[] = ['Overview', 'Purchases', 'Deposits'];

function formatUsd(value: number): string {
  return `$${value.toFixed(2)}`;
}

function MetricCard({ label, icon: Icon, value, note }: Metric) {
  return (
    <article className="loofy-home-metric" data-testid={`metric-${label.toLowerCase()}`}>
      <div className="loofy-home-metric-copy">
        <p className="loofy-home-metric-label">{label}</p>
        <p className="loofy-home-metric-value" aria-label={`${label}: ${value ?? 'unavailable'}`}>{value ?? '—'}</p>
        <p className="loofy-home-metric-note">{note ?? 'Data unavailable'}</p>
      </div>
      <span className="loofy-home-metric-icon" aria-hidden="true"><Icon size={18} strokeWidth={1.8} /></span>
    </article>
  );
}

function EmptyPanel({
  title,
  detail,
  icon: Icon = Activity,
  chart = false,
}: {
  title: string;
  detail: string;
  icon?: typeof Activity;
  chart?: boolean;
}) {
  return (
    <section className={`loofy-home-data-panel${chart ? ' is-chart' : ''}`} data-testid={`panel-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}>
      <header className="loofy-home-panel-header">
        <div>
          <h2 className="loofy-home-panel-title"><Icon size={18} aria-hidden="true" /> {title}</h2>
          {chart && <p className="loofy-home-panel-subtitle">{detail}</p>}
        </div>
        {!chart && <span className="loofy-home-unavailable">Unavailable</span>}
      </header>
      <div className={`loofy-home-empty${chart ? ' is-chart-empty' : ''}`} role="status">
        <span className="loofy-home-empty-icon"><Icon size={19} strokeWidth={1.7} aria-hidden="true" /></span>
        <p>{chart ? 'No activity data available' : 'No data available'}</p>
        <small>{detail}</small>
      </div>
    </section>
  );
}

export function HomeDashboard({ balanceUsd, depositStats }: HomeDashboardProps) {
  const [activeTab, setActiveTab] = useState<DashboardTab>('Overview');
  const announcementsQuery = useGetAccountAnnouncements({
    query: { staleTime: 0, refetchOnMount: 'always', refetchOnWindowFocus: true },
  });
  const announcements = announcementsQuery.data ?? [];

  const metricsByTab: Record<DashboardTab, Metric[]> = {
    Overview: [
      { label: 'Orders', icon: Package },
      { label: 'Spent', icon: CircleDollarSign },
      { label: 'Cards', icon: CreditCard },
      {
        label: 'Deposits',
        icon: Wallet,
        value: depositStats ? String(depositStats.totalCount) : '—',
        note: depositStats
          ? `${depositStats.paidCount} paid · ${depositStats.pendingCount} pending`
          : 'Data unavailable',
      },
    ],
    Purchases: [
      { label: 'Orders', icon: Package },
      { label: 'Spent', icon: CircleDollarSign },
      { label: 'Cards', icon: CreditCard },
      { label: 'Refunded', icon: CircleDollarSign },
    ],
    Deposits: [
      {
        label: 'Total',
        icon: Wallet,
        value: depositStats ? String(depositStats.totalCount) : '—',
        note: depositStats ? `All time ${depositStats.totalCount}` : 'Data unavailable',
      },
      {
        label: 'Paid',
        icon: CircleDollarSign,
        value: depositStats ? formatUsd(depositStats.paidAmountUsd) : '—',
        note: depositStats ? `${depositStats.paidCount} deposits` : 'Data unavailable',
      },
      {
        label: 'Pending',
        icon: Clock3,
        value: depositStats ? formatUsd(depositStats.pendingAmountUsd) : '—',
        note: depositStats ? `${depositStats.pendingCount} pending` : 'Data unavailable',
      },
      {
        label: 'Average',
        icon: Activity,
        value: depositStats ? formatUsd(depositStats.averagePaidUsd) : '—',
        note: depositStats ? `Largest ${formatUsd(depositStats.largestPaidUsd)}` : 'Data unavailable',
      },
    ],
  };

  return (
    <div className="loofy-home" data-testid="account-home-dashboard">
      <style>{`
        .loofy-home {
          --lh-ink: #e8e9e5;
          --lh-muted: #9a9f9c;
          --lh-dim: #777e7a;
          --lh-line: #292d2f;
          --lh-panel: #141618;
          --lh-panel-hi: #191c1e;
          --lh-accent: #83e2c2;
          width: 100%;
          color: var(--lh-ink);
          animation: loofy-dashboard-in .28s ease-out both;
        }
        @keyframes loofy-dashboard-in { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }
        .loofy-home * { box-sizing: border-box; }
        .loofy-home-heading { margin: 0 0 19px; }
        .loofy-home-title {
          margin: 0;
          color: var(--lh-ink);
          font-family: 'Manrope', sans-serif;
          font-size: 28px;
          font-weight: 750;
          letter-spacing: -.045em;
          line-height: 1.2;
        }
        .loofy-home-subtitle { margin: 5px 0 0; color: var(--lh-muted); font-size: 14px; line-height: 1.45; }
        .loofy-home-announcements,
        .loofy-home-balance,
        .loofy-home-data-panel,
        .loofy-home-metric {
          border: 1px solid var(--lh-line);
          border-radius: 10px;
          background: var(--lh-panel);
        }
        .loofy-home-announcements { padding: 16px 19px; }
        .loofy-home-announcements-top {
          display: flex;
          min-height: 38px;
          align-items: center;
          gap: 11px;
        }
        .loofy-home-announcement-icon,
        .loofy-home-metric-icon {
          display: grid;
          width: 38px;
          height: 38px;
          flex: 0 0 auto;
          place-items: center;
          border: 1px solid var(--lh-line);
          border-radius: 9px;
          background: var(--lh-panel-hi);
          color: var(--lh-muted);
        }
        .loofy-home-announcement-copy { min-width: 0; flex: 1; }
        .loofy-home-panel-title {
          display: flex;
          align-items: center;
          gap: 9px;
          margin: 0;
          color: var(--lh-ink);
          font-size: 14px;
          font-weight: 700;
          line-height: 1.3;
        }
        .loofy-home-panel-title svg { flex: 0 0 auto; color: var(--lh-muted); }
        .loofy-home-announcement-copy p {
          margin: 6px 0 0;
          color: var(--lh-muted);
          font-size: 13px;
          line-height: 1.45;
        }
        .loofy-home-announcement-inset {
          display: flex;
          min-height: 50px;
          align-items: center;
          margin-top: 13px;
          border: 1px solid var(--lh-line);
          border-radius: 8px;
          background: var(--lh-panel-hi);
          padding: 0 14px;
          color: var(--lh-muted);
          font-size: 13px;
          line-height: 1.4;
        }
        .loofy-home-announcement-list { display: grid; gap: 8px; margin-top: 13px; }
        .loofy-home-announcement-entry { border: 1px solid var(--lh-line); border-radius: 8px; background: var(--lh-panel-hi); padding: 12px 14px; }
        .loofy-home-announcement-entry h3 { margin: 0; color: var(--lh-ink); font-size: 13px; font-weight: 700; line-height: 1.4; }
        .loofy-home-announcement-entry p { margin: 6px 0 0; color: var(--lh-muted); font-size: 12px; line-height: 1.55; white-space: pre-wrap; overflow-wrap: anywhere; }
        .loofy-home-announcement-entry time { display: block; margin-top: 8px; color: var(--lh-dim); font-size: 10px; }
        .loofy-home-announcement-error { display: flex; min-height: 50px; align-items: center; justify-content: space-between; gap: 10px; margin-top: 13px; border: 1px solid var(--lh-line); border-radius: 8px; background: var(--lh-panel-hi); padding: 9px 14px; color: var(--lh-muted); font-size: 12px; }
        .loofy-home-announcement-error button { border: 1px solid var(--lh-line); border-radius: 5px; background: var(--lh-panel); padding: 5px 8px; color: var(--lh-ink); font: inherit; font-size: 11px; cursor: pointer; }
        .loofy-home-unavailable {
          flex: 0 0 auto;
          border: 1px solid var(--lh-line);
          border-radius: 5px;
          padding: 5px 9px;
          color: var(--lh-dim);
          font-size: 11px;
          white-space: nowrap;
        }
        .loofy-home-balance {
          display: flex;
          min-height: 103px;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
          margin-top: 14px;
          padding: 16px 19px;
        }
        .loofy-home-balance-title {
          display: flex;
          align-items: center;
          gap: 9px;
          margin: 0;
          color: var(--lh-muted);
          font-size: 11px;
          font-weight: 700;
          letter-spacing: .08em;
          text-transform: uppercase;
        }
        .loofy-home-balance-title svg { color: var(--lh-muted); }
        .loofy-home-balance-value {
          margin: 5px 0 0;
          color: var(--lh-ink);
          font-family: 'Manrope', sans-serif;
          font-size: 31px;
          font-weight: 750;
          letter-spacing: -.04em;
        }
        .loofy-home-balance-caption { margin: 3px 0 0; color: var(--lh-dim); font-size: 11px; }
        .loofy-home-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; }
        .loofy-home-action {
          display: inline-flex;
          min-height: 34px;
          align-items: center;
          justify-content: center;
          gap: 6px;
          border: 1px solid var(--lh-line);
          border-radius: 6px;
          background: var(--lh-panel-hi);
          padding: 0 10px;
          color: var(--lh-muted);
          font: inherit;
          font-size: 11px;
          font-weight: 650;
          cursor: not-allowed;
          opacity: .78;
        }
        .loofy-home-action-primary {
          display: inline-flex;
          min-height: 34px;
          align-items: center;
          justify-content: center;
          gap: 6px;
          border: 1px solid #e6e7e5;
          border-radius: 6px;
          background: #f0f1ef;
          padding: 0 12px;
          color: #161819;
          font: inherit;
          font-size: 11px;
          font-weight: 700;
          text-decoration: none;
          cursor: pointer;
          transition: background-color .15s ease;
        }
        .loofy-home-action-primary:hover { background: #ffffff; }
        .account-light .loofy-home-action-primary {
          border-color: #1f2522;
          background: #1f2522;
          color: #ffffff;
        }
        .account-light .loofy-home-action-primary:hover { background: #313935; }
        .loofy-home-deposit-stat {
          margin-top: 16px;
        }
        .loofy-home-deposit-amount {
          margin: 0;
          color: var(--lh-ink);
          font-family: 'Manrope', sans-serif;
          font-size: 26px;
          font-weight: 750;
          letter-spacing: -.04em;
        }
        .loofy-home-deposit-avg {
          margin: 5px 0 0;
          color: var(--lh-dim);
          font-size: 11px;
        }
        .loofy-home-tabs {
          display: inline-flex;
          max-width: 100%;
          align-items: center;
          gap: 3px;
          margin-top: 16px;
          border: 1px solid var(--lh-line);
          border-radius: 8px;
          background: var(--lh-panel);
          padding: 4px;
        }
        .loofy-home-tab {
          min-height: 34px;
          border: 1px solid transparent;
          border-radius: 5px;
          background: transparent;
          padding: 0 14px;
          color: var(--lh-muted);
          font: inherit;
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
          transition: color .15s ease, background-color .15s ease, border-color .15s ease;
        }
        .loofy-home-tab:hover { color: var(--lh-ink); }
        .loofy-home-tab[aria-selected="true"] {
          border-color: var(--lh-line);
          background: var(--lh-panel-hi);
          color: var(--lh-ink);
        }
        .loofy-home-metrics {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 11px;
          margin-top: 15px;
        }
        .loofy-home-metric {
          display: flex;
          min-width: 0;
          min-height: 99px;
          align-items: flex-start;
          justify-content: space-between;
          gap: 9px;
          padding: 15px;
        }
        .loofy-home-metric-copy { min-width: 0; }
        .loofy-home-metric-label {
          overflow: hidden;
          margin: 0;
          color: var(--lh-muted);
          font-size: 10px;
          font-weight: 650;
          letter-spacing: .06em;
          text-overflow: ellipsis;
          text-transform: uppercase;
          white-space: nowrap;
        }
        .loofy-home-metric-value {
          margin: 4px 0 0;
          color: var(--lh-ink);
          font-family: 'Manrope', sans-serif;
          font-size: 21px;
          font-weight: 750;
          line-height: 1.05;
        }
        .loofy-home-metric-note { margin: 5px 0 0; color: var(--lh-dim); font-size: 10px; }
        .loofy-home-metric-icon { width: 31px; height: 31px; border-radius: 8px; }
        .loofy-home-panel-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 13px;
          margin-top: 13px;
        }
        .loofy-home-trend-stack { display: grid; gap: 13px; margin-top: 13px; }
        .loofy-home-view-action {
          display: inline-flex;
          min-height: 31px;
          align-items: center;
          gap: 8px;
          margin-top: 11px;
          border: 1px solid var(--lh-line);
          border-radius: 6px;
          background: var(--lh-panel-hi);
          padding: 0 10px;
          color: var(--lh-muted);
          font: inherit;
          font-size: 11px;
          font-weight: 600;
          cursor: not-allowed;
          opacity: .8;
        }
        .loofy-home-data-panel { min-width: 0; padding: 16px; }
        .loofy-home-panel-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 13px; }
        .loofy-home-panel-subtitle { margin: 5px 0 0 26px; color: var(--lh-dim); font-size: 11px; line-height: 1.4; }
        .loofy-home-empty {
          display: flex;
          min-height: 98px;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          margin-top: 14px;
          border-top: 1px solid rgba(255,255,255,.045);
          padding: 13px 6px 3px;
          text-align: center;
        }
        .loofy-home-empty-icon {
          display: grid;
          width: 31px;
          height: 31px;
          place-items: center;
          border: 1px solid var(--lh-line);
          border-radius: 6px;
          background: var(--lh-panel-hi);
          color: var(--lh-dim);
        }
        .loofy-home-empty p { margin: 8px 0 0; color: var(--lh-muted); font-size: 11px; font-weight: 600; line-height: 1.4; }
        .loofy-home-empty small { margin-top: 4px; color: var(--lh-dim); font-size: 10px; line-height: 1.4; }
        .loofy-home-data-panel.is-chart { padding: 16px; }
        .loofy-home-empty.is-chart-empty {
          min-height: 174px;
          margin-top: 14px;
          border-top-color: rgba(255,255,255,.045);
        }
        .loofy-home-empty.is-chart-empty .loofy-home-empty-icon { width: 38px; height: 38px; }
        .account-light .loofy-home {
          --lh-ink: #252b28;
          --lh-muted: #4e5953;
          --lh-dim: #58635d;
          --lh-line: #d9dfdb;
          --lh-panel: #fbfcfa;
          --lh-panel-hi: #f1f5f2;
          --lh-accent: #27785f;
        }
        .account-light .loofy-home-empty { border-top-color: rgba(29,60,44,.08); }
        @media (max-width: 1200px) {
          .loofy-home-metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        }
        @media (max-width: 540px) {
          .loofy-home-title { font-size: 25px; }
          .loofy-home-balance { align-items: flex-start; flex-direction: column; }
          .loofy-home-actions { justify-content: flex-start; }
          .loofy-home-panel-grid { grid-template-columns: 1fr; }
          .loofy-home-announcement-inset { min-height: 48px; }
          .loofy-home-data-panel.is-chart .loofy-home-empty { min-height: 144px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .loofy-home, .loofy-home-tab { animation: none; transition: none; }
        }
      `}</style>

      <header className="loofy-home-heading">
        <h1 className="loofy-home-title" data-testid="text-dashboard-title">Dashboard</h1>
        <p className="loofy-home-subtitle" data-testid="text-dashboard-subtitle">Your account overview</p>
      </header>

      <section className="loofy-home-announcements" aria-labelledby="loofy-announcements-title" data-testid="panel-announcements">
        <div className="loofy-home-announcements-top">
          <span className="loofy-home-announcement-icon"><Bell size={19} strokeWidth={1.8} aria-hidden="true" /></span>
          <div className="loofy-home-announcement-copy">
            <h2 className="loofy-home-panel-title" id="loofy-announcements-title">Announcements</h2>
          </div>
          <span className="loofy-home-unavailable">{announcementsQuery.isLoading ? 'Loading' : announcementsQuery.isError ? 'Unavailable' : announcements.length ? `${announcements.length} published` : 'No notices'}</span>
        </div>
        {announcementsQuery.isLoading ? (
          <div className="loofy-home-announcement-inset" role="status" data-testid="status-announcements">Loading announcements…</div>
        ) : announcementsQuery.isError ? (
          <div className="loofy-home-announcement-error" role="alert" data-testid="status-announcements">
            <span>Announcements could not be loaded.</span>
            <button type="button" onClick={() => void announcementsQuery.refetch()}>Try again</button>
          </div>
        ) : announcements.length ? (
          <div className="loofy-home-announcement-list" data-testid="status-announcements">
            {announcements.map((announcement) => (
              <article className="loofy-home-announcement-entry" key={announcement.id} data-testid={`account-announcement-${announcement.id}`}>
                <h3>{announcement.title}</h3>
                <p>{announcement.message}</p>
                <time dateTime={announcement.publishedAt}>{new Date(announcement.publishedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</time>
              </article>
            ))}
          </div>
        ) : (
          <div className="loofy-home-announcement-inset" role="status" data-testid="status-announcements">No announcements have been published.</div>
        )}
      </section>

      <section className="loofy-home-balance" aria-labelledby="loofy-balance-title" data-testid="panel-balance">
        <div>
          <h2 className="loofy-home-balance-title" id="loofy-balance-title"><CircleDollarSign size={16} aria-hidden="true" /> Available balance</h2>
          <p className="loofy-home-balance-value" data-testid="text-home-balance">
            {balanceUsd !== null ? formatUsd(balanceUsd) : '—'}
          </p>
          <p className="loofy-home-balance-caption">Orders, deposits, and spend at a glance</p>
        </div>
        <div className="loofy-home-actions" aria-label="Account quick actions">
          <Link href="/account/deposit" className="loofy-home-action-primary" data-testid="button-home-deposit">
            <Plus size={14} aria-hidden="true" /> Deposit
          </Link>
          <Link href="/account/buy-cards" className="loofy-home-action" style={{ textDecoration: 'none', cursor: 'pointer', opacity: 1 }} data-testid="button-home-buy-cards"><CreditCard size={15} aria-hidden="true" /> Buy cards</Link>
          <Link href="/account/vip" className="loofy-home-action" style={{ textDecoration: 'none', cursor: 'pointer', opacity: 1 }} data-testid="button-home-vip"><Crown size={15} aria-hidden="true" /> VIP</Link>
          <Link href="/account/tickets" className="loofy-home-action" style={{ textDecoration: 'none', cursor: 'pointer', opacity: 1 }} data-testid="button-home-support"><Headphones size={15} aria-hidden="true" /> Support</Link>
        </div>
      </section>

      <div className="loofy-home-tabs" role="tablist" aria-label="Dashboard views" data-testid="dashboard-tabs">
        {tabs.map((tab) => (
          <button
            key={tab}
            className="loofy-home-tab"
            type="button"
            role="tab"
            id={`loofy-tab-${tab.toLowerCase()}`}
            aria-selected={activeTab === tab}
            aria-controls="loofy-dashboard-tabpanel"
            tabIndex={activeTab === tab ? 0 : -1}
            onClick={() => setActiveTab(tab)}
            data-testid={`tab-${tab.toLowerCase()}`}
          >
            {tab}
          </button>
        ))}
      </div>

      <div id="loofy-dashboard-tabpanel" role="tabpanel" aria-labelledby={`loofy-tab-${activeTab.toLowerCase()}`} data-testid={`tabpanel-${activeTab.toLowerCase()}`}>
        <section className="loofy-home-metrics" aria-label={`${activeTab} summary`} data-testid="dashboard-metrics">
          {metricsByTab[activeTab].map((metric) => <MetricCard key={metric.label} {...metric} />)}
        </section>

        {activeTab === 'Overview' && (
          <>
            <div className="loofy-home-panel-grid">
              {depositStats ? (
                <section className="loofy-home-data-panel" data-testid="panel-deposit-amount">
                  <header className="loofy-home-panel-header">
                    <h2 className="loofy-home-panel-title"><Wallet size={18} aria-hidden="true" /> Deposit amount</h2>
                  </header>
                  <div className="loofy-home-deposit-stat">
                    <p className="loofy-home-deposit-amount" data-testid="text-deposit-amount-total">
                      {formatUsd(depositStats.paidAmountUsd)}
                    </p>
                    <p className="loofy-home-deposit-avg">Avg {formatUsd(depositStats.averagePaidUsd)}</p>
                  </div>
                </section>
              ) : (
                <EmptyPanel title="Deposit amount" detail="Deposit totals will appear when account data is available." icon={Wallet} />
              )}
              <EmptyPanel title="Order status" detail="Order status information is not available." icon={Package} />
            </div>
            <div className="loofy-home-trend-stack">
              <EmptyPanel title="Daily purchases" detail="Purchases over time" icon={Activity} chart />
              <EmptyPanel title="Daily deposits" detail="Deposits over time" icon={Wallet} chart />
            </div>
          </>
        )}

        {activeTab === 'Purchases' && (
          <>
            <button className="loofy-home-view-action" type="button" disabled title="Order history is not available yet" data-testid="button-view-orders">
              <Package size={15} aria-hidden="true" /> View my orders
            </button>
            <div className="loofy-home-trend-stack">
              <EmptyPanel title="Monthly purchases" detail="Purchase activity over time" icon={Activity} chart />
            </div>
          </>
        )}

        {activeTab === 'Deposits' && (
          <>
            <Link href="/account/my-deposits" className="loofy-home-view-action" style={{ textDecoration: 'none', cursor: 'pointer', opacity: 1 }} data-testid="button-view-deposits">
              <Wallet size={15} aria-hidden="true" /> View my deposits
            </Link>
            <div className="loofy-home-trend-stack">
              <EmptyPanel title="Monthly deposits" detail="Deposit activity over time" icon={Activity} chart />
              <EmptyPanel title="Weekly deposits" detail="Deposits over time" icon={Wallet} chart />
            </div>
          </>
        )}
      </div>

    </div>
  );
}
