import {
  CircleDollarSign,
  Clock3,
  Copy,
  Gift,
  Link2,
  Users,
} from 'lucide-react';

const referralMetrics = [
  { label: 'Total Referrals', icon: Users, detail: 'Referral tracking unavailable' },
  { label: 'Total Rewards', icon: CircleDollarSign, detail: 'Reward terms not configured' },
  { label: 'Total Deposits', icon: Link2, detail: 'Referral data unavailable' },
  { label: 'Paid Referrals', icon: Clock3, detail: 'Referral data unavailable' },
];

const referralSteps = [
  {
    title: 'Get your referral link',
    detail: 'Your personal link will appear when the referral program is enabled.',
  },
  {
    title: 'Share it with friends',
    detail: 'The sharing process and qualifying conditions are not configured yet.',
  },
  {
    title: 'Check your activity',
    detail: 'Referral counts and rewards will appear when tracking is available.',
  },
];

export function ReferralPage() {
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
        .referral-process,
        .referral-notes {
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
        .referral-status {
          flex: 0 0 auto;
          border: 1px solid var(--ref-line);
          border-radius: 6px;
          padding: 6px 9px;
          color: var(--ref-dim);
          font-size: 11px;
          white-space: nowrap;
        }
        .referral-link-panel { margin-top: 14px; padding: 17px 19px; }
        .referral-link-copy { margin: 5px 0 14px; color: var(--ref-muted); font-size: 12px; line-height: 1.5; }
        .referral-field + .referral-field { margin-top: 11px; }
        .referral-field-label {
          display: block;
          margin-bottom: 5px;
          color: var(--ref-muted);
          font-size: 11px;
          font-weight: 650;
        }
        .referral-field-row { display: flex; align-items: center; gap: 8px; }
        .referral-field-input {
          width: 100%;
          min-width: 0;
          height: 36px;
          border: 1px solid var(--ref-line);
          border-radius: 6px;
          background: var(--ref-panel-raised);
          padding: 0 11px;
          color: var(--ref-dim);
          font: inherit;
          font-size: 12px;
        }
        .referral-copy-button {
          display: grid;
          width: 36px;
          height: 36px;
          flex: 0 0 auto;
          place-items: center;
          border: 1px solid var(--ref-line);
          border-radius: 6px;
          background: var(--ref-panel-raised);
          color: var(--ref-dim);
          cursor: not-allowed;
          opacity: .65;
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
        .referral-step-copy h3 { margin: 1px 0 0; color: var(--ref-ink); font-size: 12px; font-weight: 700; }
        .referral-step-copy p { margin: 4px 0 0; color: var(--ref-muted); font-size: 11px; line-height: 1.45; }
        .account-light .loofy-referral {
          --ref-ink: #252b28;
          --ref-muted: #4e5953;
          --ref-dim: #58635d;
          --ref-line: #d9dfdb;
          --ref-panel: #fbfcfa;
          --ref-panel-raised: #f1f5f2;
          --ref-accent: #27785f;
        }
        @media (max-width: 1200px) {
          .referral-metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        }
        @media (max-width: 540px) {
          .referral-title { font-size: 25px; }
          .referral-banner { align-items: flex-start; gap: 10px; padding: 14px; }
          .referral-status { font-size: 10px; padding: 5px 7px; }
          .referral-link-panel, .referral-process { padding: 14px; }
          .referral-metrics { grid-template-columns: 1fr; }
          .referral-metric { min-height: 82px; }
        }
      `}</style>

      <header className="referral-heading">
        <h1 className="referral-title" data-testid="text-referral-title">Referral Program</h1>
        <p className="referral-subtitle">Your referral tools and activity</p>
      </header>

      <section className="referral-banner" aria-labelledby="referral-program-title" data-testid="panel-referral-program">
        <span className="referral-icon"><Gift size={19} aria-hidden="true" /></span>
        <div className="referral-banner-copy">
          <h2 className="referral-section-title" id="referral-program-title">Referral Program</h2>
          <p>Referral details, eligibility, and rewards will appear here once the program is configured.</p>
        </div>
        <span className="referral-status">Not available yet</span>
      </section>

      <section className="referral-link-panel" aria-labelledby="referral-link-title" data-testid="panel-referral-link">
        <h2 className="referral-section-title" id="referral-link-title">Your Referral Link</h2>
        <p className="referral-link-copy">Referral sharing is unavailable until a real referral link is connected to your account.</p>
        <div className="referral-field">
          <label className="referral-field-label" htmlFor="referral-url">Referral URL</label>
          <div className="referral-field-row">
            <input className="referral-field-input" id="referral-url" disabled value="Unavailable" readOnly />
            <button className="referral-copy-button" type="button" disabled aria-label="Copy referral URL unavailable" data-testid="button-copy-referral-url">
              <Copy size={15} aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className="referral-field">
          <label className="referral-field-label" htmlFor="referral-code">Referral Code</label>
          <div className="referral-field-row">
            <input className="referral-field-input" id="referral-code" disabled value="Unavailable" readOnly />
            <button className="referral-copy-button" type="button" disabled aria-label="Copy referral code unavailable" data-testid="button-copy-referral-code">
              <Copy size={15} aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      <section className="referral-metrics" aria-label="Referral totals" data-testid="list-referral-metrics">
        {referralMetrics.map(({ label, icon: Icon, detail }) => (
          <article className="referral-metric" key={label} data-testid={`metric-referral-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}>
            <div className="referral-metric-copy">
              <p className="referral-metric-label">{label}</p>
              <p className="referral-metric-value" aria-label={`${label} unavailable`}>—</p>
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
