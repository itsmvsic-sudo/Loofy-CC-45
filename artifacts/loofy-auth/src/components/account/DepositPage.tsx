import { CircleDollarSign, Coins, LockKeyhole } from 'lucide-react';

export function DepositPage() {
  return (
    <div className="loofy-deposit" data-testid="account-deposit-page">
      <style>{`
        .loofy-deposit {
          --deposit-ink: #e8e9e5;
          --deposit-muted: #9a9f9c;
          --deposit-dim: #777e7a;
          --deposit-line: #292d2f;
          --deposit-panel: #141618;
          --deposit-panel-raised: #191c1e;
          --deposit-accent: #83e2c2;
          width: 100%;
          color: var(--deposit-ink);
        }
        .loofy-deposit * { box-sizing: border-box; }
        .deposit-heading { margin: 0 0 19px; }
        .deposit-title {
          margin: 0;
          color: var(--deposit-ink);
          font-family: 'Manrope', sans-serif;
          font-size: 28px;
          font-weight: 750;
          letter-spacing: -.045em;
          line-height: 1.2;
        }
        .deposit-subtitle { margin: 5px 0 0; color: var(--deposit-muted); font-size: 14px; line-height: 1.45; }
        .deposit-card {
          width: min(900px, 100%);
          margin: 25px auto 0;
          border: 1px solid var(--deposit-line);
          border-radius: 10px;
          background: var(--deposit-panel);
          padding: 19px;
        }
        .deposit-method-row { display: flex; align-items: center; gap: 9px; margin-bottom: 18px; }
        .deposit-method {
          display: inline-flex;
          min-height: 35px;
          align-items: center;
          gap: 8px;
          border: 1px solid var(--deposit-line);
          border-radius: 7px;
          background: var(--deposit-panel-raised);
          padding: 0 12px;
          color: var(--deposit-ink);
          font: inherit;
          font-size: 12px;
          font-weight: 650;
        }
        .deposit-method.is-selected { border-color: #646b67; background: #e8e9e7; color: #202321; }
        .deposit-provider-status {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          margin-left: auto;
          color: var(--deposit-dim);
          font-size: 11px;
        }
        .deposit-provider-status svg { color: var(--deposit-muted); }
        .deposit-field { margin-top: 14px; }
        .deposit-label {
          display: block;
          margin-bottom: 6px;
          color: var(--deposit-muted);
          font-size: 12px;
          font-weight: 650;
        }
        .deposit-input {
          display: block;
          width: 100%;
          min-height: 38px;
          border: 1px solid var(--deposit-line);
          border-radius: 6px;
          background: var(--deposit-panel-raised);
          padding: 0 11px;
          color: var(--deposit-dim);
          font: inherit;
          font-size: 12px;
          opacity: 1;
        }
        .deposit-input:disabled { cursor: not-allowed; opacity: 1; }
        .deposit-amount-wrap { position: relative; }
        .deposit-amount-wrap svg { position: absolute; top: 50%; left: 11px; color: var(--deposit-dim); transform: translateY(-50%); }
        .deposit-amount-wrap .deposit-input { padding-left: 36px; }
        .deposit-provider-note {
          display: flex;
          align-items: flex-start;
          gap: 9px;
          margin-top: 15px;
          border: 1px solid var(--deposit-line);
          border-radius: 7px;
          background: var(--deposit-panel-raised);
          padding: 11px 12px;
          color: var(--deposit-muted);
          font-size: 11px;
          line-height: 1.5;
        }
        .deposit-provider-note svg { flex: 0 0 auto; margin-top: 1px; color: var(--deposit-dim); }
        .deposit-submit {
          display: block;
          width: 100%;
          min-height: 38px;
          margin-top: 16px;
          border: 1px solid #363a3c;
          border-radius: 6px;
          background: #292c2e;
          color: #8c9290;
          font: inherit;
          font-size: 12px;
          font-weight: 650;
          cursor: not-allowed;
        }
        .account-light .loofy-deposit {
          --deposit-ink: #252b28;
          --deposit-muted: #4e5953;
          --deposit-dim: #58635d;
          --deposit-line: #d9dfdb;
          --deposit-panel: #fbfcfa;
          --deposit-panel-raised: #f1f5f2;
          --deposit-accent: #27785f;
        }
        .account-light .deposit-method.is-selected { border-color: #cfd7d2; background: #e9eeeb; color: #252b28; }
        .account-light .deposit-submit { border-color: #d3d9d5; background: #e7ebe8; color: #68716c; }
        @media (max-width: 540px) {
          .deposit-title { font-size: 25px; }
          .deposit-card { margin-top: 18px; padding: 14px; }
          .deposit-method-row { flex-wrap: wrap; }
          .deposit-provider-status { width: 100%; margin-left: 0; }
        }
      `}</style>

      <header className="deposit-heading">
        <h1 className="deposit-title" data-testid="text-deposit-title">Deposit</h1>
        <p className="deposit-subtitle">Deposit funds to your account</p>
      </header>

      <section className="deposit-card" aria-label="Cryptocurrency deposit" data-testid="panel-deposit-form">
        <div className="deposit-method-row">
          <button className="deposit-method is-selected" type="button" disabled aria-pressed="true">
            <Coins size={15} aria-hidden="true" />
            Crypto
          </button>
          <span className="deposit-provider-status" data-testid="status-deposit-provider">
            <LockKeyhole size={13} aria-hidden="true" />
            NOWPayments unavailable
          </span>
        </div>

        <div className="deposit-field">
          <label className="deposit-label" htmlFor="deposit-coin">Coin</label>
          <select className="deposit-input" id="deposit-coin" disabled defaultValue="">
            <option value="">Connect a provider to load coins</option>
          </select>
        </div>

        <div className="deposit-field">
          <label className="deposit-label" htmlFor="deposit-network">Network</label>
          <select className="deposit-input" id="deposit-network" disabled defaultValue="">
            <option value="">Connect a provider to load networks</option>
          </select>
        </div>

        <div className="deposit-field">
          <label className="deposit-label" htmlFor="deposit-amount">Amount (USD)</label>
          <div className="deposit-amount-wrap">
            <CircleDollarSign size={15} aria-hidden="true" />
            <input
              className="deposit-input"
              id="deposit-amount"
              type="text"
              value="Unavailable"
              disabled
              readOnly
              aria-label="Deposit amount unavailable"
            />
          </div>
        </div>

        <p className="deposit-provider-note" role="status">
          <LockKeyhole size={14} aria-hidden="true" />
          No deposit will be created until a supported payment provider is connected.
        </p>
        <button className="deposit-submit" type="button" disabled data-testid="button-create-deposit">
          Create Deposit
        </button>
      </section>
    </div>
  );
}
