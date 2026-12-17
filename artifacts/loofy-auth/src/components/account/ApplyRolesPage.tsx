import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@clerk/react';
import { AlertCircle, CheckCircle2, KeyRound, Loader2, RefreshCw, Store } from 'lucide-react';

type RoleStatus = 'none' | 'pending' | 'approved' | 'rejected';

type RoleApplication = {
  id: number;
  role: 'seller' | 'reseller';
  message: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  updatedAt: string;
};

type ApplicationsResponse = {
  sellerStatus: RoleStatus;
  resellerStatus: RoleStatus;
  applications: RoleApplication[];
};

const apiBase = `${import.meta.env.BASE_URL}api`;

function formatRoleStatus(role: 'seller' | 'reseller', status: RoleStatus): string {
  if (status === 'approved') return role === 'seller' ? 'Approved seller' : 'Approved reseller';
  if (status === 'pending') return 'Pending admin review';
  if (status === 'rejected') return 'Rejected (you can apply again)';
  return role === 'seller' ? 'Not a seller yet' : 'Not a reseller yet';
}

export function ApplyRolesPage() {
  const { getToken } = useAuth();
  const [sellerStatus, setSellerStatus] = useState<RoleStatus>('none');
  const [resellerStatus, setResellerStatus] = useState<RoleStatus>('none');
  const [applications, setApplications] = useState<RoleApplication[]>([]);
  const [sellerMessage, setSellerMessage] = useState('');
  const [resellerMessage, setResellerMessage] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [submittingRole, setSubmittingRole] = useState<'seller' | 'reseller' | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadApplications = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const token = await getToken();
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(`${apiBase}/role-applications`, {
        headers,
        credentials: 'same-origin',
      });
      const data = (await res.json()) as ApplicationsResponse & { error?: string };
      if (!res.ok || !Array.isArray(data.applications)) {
        setError(data.error || 'Could not load applications.');
        return;
      }
      setSellerStatus(data.sellerStatus);
      setResellerStatus(data.resellerStatus);
      setApplications(data.applications);
    } catch {
      setError('Could not load applications.');
    } finally {
      setIsLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    void loadApplications();
  }, [loadApplications]);

  const handleApply = async (role: 'seller' | 'reseller') => {
    setSubmittingRole(role);
    setError('');
    setNotice('');
    try {
      const token = await getToken();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;
      const message = role === 'seller' ? sellerMessage : resellerMessage;
      const res = await fetch(`${apiBase}/role-applications`, {
        method: 'POST',
        headers,
        credentials: 'same-origin',
        body: JSON.stringify({ role, message }),
      });
      const data = (await res.json()) as { application?: RoleApplication; error?: string };
      if (!res.ok || !data.application) {
        setError(data.error || 'Could not submit application.');
        return;
      }
      if (role === 'seller') {
        setSellerStatus('pending');
        setSellerMessage('');
      } else {
        setResellerStatus('pending');
        setResellerMessage('');
      }
      setApplications((prev) => [data.application!, ...prev]);
      setNotice(`Your ${role} application has been submitted for admin review.`);
    } catch {
      setError('Network error while submitting application.');
    } finally {
      setSubmittingRole(null);
    }
  };

  return (
    <div className="loofy-roles" data-testid="account-apply-roles-page">
      <style>{`
        .loofy-roles {
          --rl-ink: #f0f1ee;
          --rl-muted: #9a9f9c;
          --rl-dim: #757c78;
          --rl-line: #282c2e;
          --rl-panel: #131517;
          --rl-panel-hi: #191c1e;
          width: min(860px, 100%);
          margin: 0 auto;
          color: var(--rl-ink);
        }
        .loofy-roles * { box-sizing: border-box; }
        .rl-heading { margin: 0 0 20px; }
        .rl-title {
          margin: 0;
          color: var(--rl-ink);
          font-family: 'Manrope', sans-serif;
          font-size: 28px;
          font-weight: 750;
          letter-spacing: -.045em;
          line-height: 1.2;
        }
        .rl-subtitle { margin: 6px 0 0; color: var(--rl-muted); font-size: 14px; line-height: 1.5; }
        .rl-role-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 14px;
        }
        .rl-card {
          border: 1px solid var(--rl-line);
          border-radius: 12px;
          background: var(--rl-panel);
          padding: 20px;
        }
        .rl-card + .rl-card, .rl-section { margin-top: 14px; }
        .rl-role-title {
          display: flex;
          align-items: center;
          gap: 9px;
          margin: 0;
          color: var(--rl-ink);
          font-size: 16px;
          font-weight: 700;
        }
        .rl-role-copy { margin: 8px 0 0; color: var(--rl-muted); font-size: 12px; line-height: 1.5; }
        .rl-status { margin: 14px 0 0; color: var(--rl-muted); font-size: 12px; }
        .rl-status strong { color: var(--rl-ink); font-weight: 700; }
        .rl-label { display: block; margin: 14px 0 6px; color: var(--rl-ink); font-size: 12px; font-weight: 650; }
        .rl-textarea {
          width: 100%;
          min-height: 76px;
          border: 1px solid var(--rl-line);
          border-radius: 8px;
          background: var(--rl-panel-hi);
          padding: 10px 12px;
          color: var(--rl-ink);
          font: inherit;
          font-size: 13px;
          resize: vertical;
          outline: none;
        }
        .rl-textarea:focus { border-color: #52595d; }
        .rl-btn {
          display: inline-flex;
          min-height: 36px;
          align-items: center;
          justify-content: center;
          gap: 7px;
          margin-top: 14px;
          border: 1px solid #e6e7e5;
          border-radius: 8px;
          background: #f0f1ef;
          padding: 0 15px;
          color: #161819;
          font: inherit;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
          transition: background-color .15s ease, opacity .15s ease;
        }
        .rl-btn:hover:not(:disabled) { background: #ffffff; }
        .rl-btn:disabled { opacity: .55; cursor: not-allowed; }
        .rl-btn.is-secondary {
          border-color: var(--rl-line);
          background: var(--rl-panel-hi);
          color: var(--rl-ink);
          font-weight: 650;
        }
        .rl-btn.is-secondary:hover:not(:disabled) { border-color: #464c50; background: #222629; }
        .rl-steps { display: grid; gap: 10px; margin: 14px 0 0; padding: 0; list-style: none; }
        .rl-steps li { color: var(--rl-muted); font-size: 12px; line-height: 1.55; }
        .rl-steps strong { color: var(--rl-ink); font-weight: 700; }
        .rl-app-list { display: grid; gap: 9px; margin-top: 14px; }
        .rl-app-row {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          border: 1px solid var(--rl-line);
          border-radius: 8px;
          background: var(--rl-panel-hi);
          padding: 11px 13px;
          font-size: 12px;
        }
        .rl-app-meta { display: flex; align-items: center; gap: 8px; }
        .rl-pill {
          display: inline-flex;
          align-items: center;
          border: 1px solid var(--rl-line);
          border-radius: 999px;
          padding: 2px 9px;
          font-size: 11px;
          font-weight: 650;
          text-transform: capitalize;
        }
        .rl-pill.is-pending { border-color: rgba(245, 158, 11, .35); background: rgba(245, 158, 11, .12); color: #fbbf24; }
        .rl-pill.is-approved { border-color: rgba(34, 197, 94, .35); background: rgba(34, 197, 94, .12); color: #4ade80; }
        .rl-pill.is-rejected { border-color: rgba(239, 68, 68, .35); background: rgba(239, 68, 68, .12); color: #f87171; }
        .rl-empty { margin: 14px 0 0; color: var(--rl-muted); font-size: 12px; }
        .rl-feedback {
          display: flex;
          align-items: center;
          gap: 8px;
          margin-top: 14px;
          border-radius: 8px;
          padding: 10px 12px;
          font-size: 12px;
        }
        .rl-feedback.is-error { border: 1px solid rgba(239, 68, 68, .35); background: rgba(239, 68, 68, .1); color: #fca5a5; }
        .rl-feedback.is-success { border: 1px solid rgba(34, 197, 94, .35); background: rgba(34, 197, 94, .12); color: #86efac; }
        .rl-spin { animation: rl-spin .9s linear infinite; }
        @keyframes rl-spin { to { transform: rotate(360deg); } }

        .account-light .loofy-roles {
          --rl-ink: #1e2421;
          --rl-muted: #4c5751;
          --rl-dim: #66706a;
          --rl-line: #d6dcd8;
          --rl-panel: #fbfcfa;
          --rl-panel-hi: #f1f4f2;
        }
        .account-light .rl-btn { border-color: #1f2522; background: #1f2522; color: #ffffff; }
        .account-light .rl-btn:hover:not(:disabled) { background: #313935; }
        .account-light .rl-btn.is-secondary { border-color: #d6dcd8; background: #f1f4f2; color: #1e2421; }
        .account-light .rl-btn.is-secondary:hover:not(:disabled) { border-color: #b7c2bc; background: #e7ede9; }

        @media (max-width: 720px) {
          .rl-role-grid { grid-template-columns: 1fr; }
          .rl-title { font-size: 25px; }
        }
      `}</style>

      <header className="rl-heading">
        <h1 className="rl-title" data-testid="text-apply-roles-title">Seller &amp; Reseller</h1>
        <p className="rl-subtitle">
          Apply below. An admin must approve before you can stock inventory or use the reseller API. You can apply for both roles separately.
        </p>
      </header>

      <div className="rl-role-grid">
        <section className="rl-card" data-testid="panel-apply-seller">
          <h2 className="rl-role-title">
            <Store size={17} aria-hidden="true" />
            Seller
          </h2>
          <p className="rl-role-copy">
            Stock gift card inventory, earn from sales, and withdraw seller balance. Uses the Seller Panel after approval.
          </p>
          <p className="rl-status" data-testid="status-seller">
            <strong>Status:</strong> {formatRoleStatus('seller', sellerStatus)}
          </p>
          <label className="rl-label" htmlFor="seller-message">Message (optional)</label>
          <textarea
            id="seller-message"
            className="rl-textarea"
            placeholder="e.g. I want to stock digital gift cards"
            value={sellerMessage}
            onChange={(e) => setSellerMessage(e.target.value)}
            disabled={sellerStatus === 'pending' || sellerStatus === 'approved' || submittingRole === 'seller'}
            data-testid="input-seller-message"
          />
          <button
            type="button"
            className="rl-btn"
            disabled={sellerStatus === 'pending' || sellerStatus === 'approved' || submittingRole !== null}
            onClick={() => void handleApply('seller')}
            data-testid="button-apply-seller"
          >
            {submittingRole === 'seller' ? (
              <>
                <Loader2 size={14} className="rl-spin" aria-hidden="true" />
                Submitting...
              </>
            ) : sellerStatus === 'pending' ? (
              'Application Pending'
            ) : sellerStatus === 'approved' ? (
              'Approved Seller'
            ) : (
              'Apply as Seller'
            )}
          </button>
        </section>

        <section className="rl-card" data-testid="panel-apply-reseller">
          <h2 className="rl-role-title">
            <KeyRound size={17} aria-hidden="true" />
            Reseller
          </h2>
          <p className="rl-role-copy">
            Connect inventory directly from Loofy.cc onto your own platform.
          </p>
          <p className="rl-status" data-testid="status-reseller">
            <strong>Status:</strong> {formatRoleStatus('reseller', resellerStatus)}
          </p>
          <label className="rl-label" htmlFor="reseller-message">Message (optional)</label>
          <textarea
            id="reseller-message"
            className="rl-textarea"
            placeholder="e.g. Building an integration for my shop"
            value={resellerMessage}
            onChange={(e) => setResellerMessage(e.target.value)}
            disabled={resellerStatus === 'pending' || resellerStatus === 'approved' || submittingRole === 'reseller'}
            data-testid="input-reseller-message"
          />
          <button
            type="button"
            className="rl-btn"
            disabled={resellerStatus === 'pending' || resellerStatus === 'approved' || submittingRole !== null}
            onClick={() => void handleApply('reseller')}
            data-testid="button-apply-reseller"
          >
            {submittingRole === 'reseller' ? (
              <>
                <Loader2 size={14} className="rl-spin" aria-hidden="true" />
                Submitting...
              </>
            ) : resellerStatus === 'pending' ? (
              'Application Pending'
            ) : resellerStatus === 'approved' ? (
              'Approved Reseller'
            ) : (
              'Apply as Reseller'
            )}
          </button>
        </section>
      </div>

      {error && (
        <div className="rl-feedback is-error" role="alert">
          <AlertCircle size={15} aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="rl-feedback is-success" role="status">
          <CheckCircle2 size={15} aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      <section className="rl-card rl-section" aria-labelledby="rl-how-title">
        <h2 className="rl-role-title" id="rl-how-title">How it works</h2>
        <ol className="rl-steps">
          <li><strong>1. Apply</strong> — submit seller and/or reseller. A pending application blocks a second apply of the same type.</li>
          <li><strong>2. Chat while pending</strong> — open a support ticket to talk with an admin (text + images) while under review.</li>
          <li><strong>3. Wait for admin</strong> — they approve or reject. After reject you can apply again.</li>
          <li><strong>4. Seller approved</strong> — Seller Panel unlocks (manage inventory, track sales, withdraw).</li>
          <li><strong>5. Reseller approved</strong> — you get an API key (shown once on approve / rotate). Balance is the same wallet as the site.</li>
        </ol>
      </section>

      <section className="rl-card rl-section" aria-labelledby="rl-apps-title" data-testid="panel-role-applications">
        <h2 className="rl-role-title" id="rl-apps-title">Your applications</h2>
        <p className="rl-role-copy" style={{ marginTop: 4 }}>Newest first</p>

        {isLoading && applications.length === 0 ? (
          <p className="rl-empty">Loading applications...</p>
        ) : applications.length === 0 ? (
          <p className="rl-empty" data-testid="role-applications-empty">No applications yet.</p>
        ) : (
          <div className="rl-app-list">
            {applications.map((app) => (
              <div className="rl-app-row" key={app.id} data-testid={`role-application-${app.id}`}>
                <div className="rl-app-meta">
                  <strong style={{ textTransform: 'capitalize' }}>{app.role}</strong>
                  <span className={`rl-pill is-${app.status}`}>{app.status}</span>
                  {app.message && <span style={{ color: 'var(--rl-muted)' }}>· {app.message}</span>}
                </div>
                <span style={{ color: 'var(--rl-dim)' }}>
                  {new Date(app.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}

        <button
          type="button"
          className="rl-btn is-secondary"
          disabled={isLoading}
          onClick={() => void loadApplications()}
          data-testid="button-refresh-applications"
        >
          <RefreshCw size={13} className={isLoading ? 'rl-spin' : undefined} aria-hidden="true" />
          Refresh
        </button>
      </section>
    </div>
  );
}
