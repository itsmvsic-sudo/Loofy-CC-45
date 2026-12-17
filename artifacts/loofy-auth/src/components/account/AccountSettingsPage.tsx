import { type FormEvent, useEffect, useState } from 'react';
import { useAuth, useUser } from '@clerk/react';
import { AlertCircle, CheckCircle2, KeyRound, Loader2, Trash2 } from 'lucide-react';

const apiBase = `${import.meta.env.BASE_URL}api`;

type DeletionRequest = {
  id: number;
  status: string;
  createdAt: string;
};

function readClerkError(err: unknown): string {
  if (err && typeof err === 'object') {
    const errors = (err as { errors?: Array<{ longMessage?: string; message?: string }> }).errors;
    if (Array.isArray(errors) && errors[0]) {
      return errors[0].longMessage || errors[0].message || 'Could not update password.';
    }
    if ('message' in err && typeof (err as { message?: unknown }).message === 'string') {
      return (err as { message: string }).message;
    }
  }
  return 'Could not update password.';
}

export function AccountSettingsPage() {
  const { user } = useUser();
  const { getToken } = useAuth();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');

  const [deletionRequest, setDeletionRequest] = useState<DeletionRequest | null>(null);
  const [isLoadingDeletion, setIsLoadingDeletion] = useState(true);
  const [confirmDeleteStep, setConfirmDeleteStep] = useState(false);
  const [isSubmittingDeletion, setIsSubmittingDeletion] = useState(false);
  const [deletionError, setDeletionError] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      setIsLoadingDeletion(true);
      try {
        const token = await getToken();
        const headers: Record<string, string> = {};
        if (token) headers.Authorization = `Bearer ${token}`;
        const res = await fetch(`${apiBase}/account/deletion-request`, {
          headers,
          credentials: 'same-origin',
        });
        if (!res.ok || !active) return;
        const data = (await res.json()) as { request?: DeletionRequest | null };
        setDeletionRequest(data.request ?? null);
      } finally {
        if (active) setIsLoadingDeletion(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [getToken]);

  const handleResetPasswordForm = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPasswordError('');
    setPasswordSuccess('');
  };

  const handleUpdatePassword = async (event: FormEvent) => {
    event.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');

    if (!user) return;
    if (newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New password and confirmation do not match.');
      return;
    }

    setIsUpdatingPassword(true);
    try {
      await user.updatePassword({
        currentPassword: currentPassword || undefined,
        newPassword,
        signOutOfOtherSessions: false,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordSuccess('Your password has been updated.');
    } catch (err) {
      setPasswordError(readClerkError(err));
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const handleRequestDeletion = async () => {
    setIsSubmittingDeletion(true);
    setDeletionError('');
    try {
      const token = await getToken();
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(`${apiBase}/account/deletion-request`, {
        method: 'POST',
        headers,
        credentials: 'same-origin',
      });
      const data = (await res.json()) as { request?: DeletionRequest; error?: string };
      if (!res.ok || !data.request) {
        setDeletionError(data.error || 'Could not submit deletion request.');
        return;
      }
      setDeletionRequest(data.request);
      setConfirmDeleteStep(false);
    } catch {
      setDeletionError('Network error while submitting request.');
    } finally {
      setIsSubmittingDeletion(false);
    }
  };

  const handleCancelDeletion = async () => {
    setIsSubmittingDeletion(true);
    setDeletionError('');
    try {
      const token = await getToken();
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(`${apiBase}/account/deletion-request`, {
        method: 'DELETE',
        headers,
        credentials: 'same-origin',
      });
      if (res.ok) setDeletionRequest(null);
    } finally {
      setIsSubmittingDeletion(false);
    }
  };

  return (
    <div className="loofy-settings" data-testid="account-settings-page">
      <style>{`
        .loofy-settings {
          --st-ink: #f0f1ee;
          --st-muted: #9a9f9c;
          --st-dim: #757c78;
          --st-line: #282c2e;
          --st-panel: #131517;
          --st-panel-hi: #191c1e;
          width: 100%;
          color: var(--st-ink);
        }
        .loofy-settings * { box-sizing: border-box; }
        .st-heading { margin: 0 0 22px; }
        .st-title {
          margin: 0;
          color: var(--st-ink);
          font-family: 'Manrope', sans-serif;
          font-size: 28px;
          font-weight: 750;
          letter-spacing: -.045em;
          line-height: 1.2;
        }
        .st-subtitle { margin: 5px 0 0; color: var(--st-muted); font-size: 14px; line-height: 1.45; }
        .st-stack {
          display: grid;
          gap: 14px;
          width: min(560px, 100%);
          margin: 10px auto 0;
        }
        .st-card {
          border: 1px solid var(--st-line);
          border-radius: 12px;
          background: var(--st-panel);
          padding: 20px;
        }
        .st-card.is-danger {
          border-color: rgba(239, 68, 68, .35);
          background: linear-gradient(180deg, rgba(127, 29, 29, .1), var(--st-panel) 55%);
        }
        .st-card-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
        }
        .st-card-title {
          display: flex;
          align-items: center;
          gap: 8px;
          margin: 0;
          color: var(--st-ink);
          font-size: 15px;
          font-weight: 700;
        }
        .st-card-title.is-danger { color: #f87171; }
        .st-card-sub {
          margin: 6px 0 0;
          color: var(--st-muted);
          font-size: 12px;
          line-height: 1.5;
        }
        .st-pill {
          display: inline-flex;
          align-items: center;
          border: 1px solid var(--st-line);
          border-radius: 999px;
          background: var(--st-panel-hi);
          padding: 2px 10px;
          color: var(--st-muted);
          font-size: 11px;
          font-weight: 650;
        }
        .st-pill.is-enabled {
          border-color: rgba(34, 197, 94, .35);
          background: rgba(34, 197, 94, .12);
          color: #4ade80;
        }
        .st-field { margin-top: 14px; }
        .st-two-col {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px;
          margin-top: 12px;
        }
        .st-label {
          display: block;
          margin-bottom: 6px;
          color: var(--st-ink);
          font-size: 12px;
          font-weight: 650;
        }
        .st-req { color: #ef4444; }
        .st-input {
          width: 100%;
          height: 38px;
          border: 1px solid var(--st-line);
          border-radius: 7px;
          background: var(--st-panel-hi);
          padding: 0 11px;
          color: var(--st-ink);
          font: inherit;
          font-size: 13px;
          outline: none;
        }
        .st-input:focus { border-color: #52595d; }
        .st-form-actions {
          display: flex;
          align-items: center;
          justify-content: flex-end;
          gap: 8px;
          margin-top: 16px;
        }
        .st-btn {
          display: inline-flex;
          min-height: 35px;
          align-items: center;
          justify-content: center;
          gap: 7px;
          border: 1px solid var(--st-line);
          border-radius: 7px;
          background: var(--st-panel-hi);
          padding: 0 13px;
          color: var(--st-ink);
          font: inherit;
          font-size: 12px;
          font-weight: 650;
          cursor: pointer;
          transition: background-color .15s ease, border-color .15s ease;
        }
        .st-btn:hover:not(:disabled) { border-color: #464c50; background: #222629; }
        .st-btn.is-primary {
          border-color: #e6e7e5;
          background: #f0f1ef;
          color: #161819;
          font-weight: 700;
        }
        .st-btn.is-primary:hover:not(:disabled) { background: #ffffff; }
        .st-btn.is-danger {
          border-color: rgba(239, 68, 68, .5);
          background: #991b1b;
          color: #ffffff;
          font-weight: 700;
        }
        .st-btn.is-danger:hover:not(:disabled) { background: #b91c1c; }
        .st-btn:disabled { opacity: .6; cursor: not-allowed; }
        .st-danger-foot {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin-top: 18px;
        }
        .st-danger-note { color: var(--st-muted); font-size: 12px; }
        .st-feedback {
          display: flex;
          align-items: center;
          gap: 7px;
          margin-top: 12px;
          font-size: 12px;
        }
        .st-feedback.is-error { color: #fca5a5; }
        .st-feedback.is-success { color: #86efac; }
        .st-spin { animation: st-spin .9s linear infinite; }
        @keyframes st-spin { to { transform: rotate(360deg); } }

        .account-light .loofy-settings {
          --st-ink: #1e2421;
          --st-muted: #4c5751;
          --st-dim: #66706a;
          --st-line: #d6dcd8;
          --st-panel: #fbfcfa;
          --st-panel-hi: #f1f4f2;
        }
        .account-light .st-btn.is-primary { border-color: #1f2522; background: #1f2522; color: #ffffff; }
        .account-light .st-btn.is-primary:hover:not(:disabled) { background: #313935; }
        .account-light .st-card.is-danger {
          border-color: rgba(220, 38, 38, .35);
          background: linear-gradient(180deg, #fef2f2, #fbfcfa 55%);
        }
        .account-light .st-card-title.is-danger { color: #b91c1c; }
        .account-light .st-feedback.is-error { color: #b91c1c; }
        .account-light .st-feedback.is-success { color: #166534; }

        @media (max-width: 540px) {
          .st-title { font-size: 25px; }
          .st-two-col { grid-template-columns: 1fr; }
          .st-card { padding: 16px; }
        }
      `}</style>

      <header className="st-heading">
        <h1 className="st-title" data-testid="text-settings-title">Account Management</h1>
        <p className="st-subtitle">Password, security, and account controls in one place</p>
      </header>

      <div className="st-stack">
        <form className="st-card" onSubmit={(e) => void handleUpdatePassword(e)} data-testid="panel-change-password">
          <h2 className="st-card-title">
            <KeyRound size={16} aria-hidden="true" />
            Change Password
          </h2>
          <p className="st-card-sub">Update your password to keep your account secure.</p>

          <div className="st-field">
            <label className="st-label" htmlFor="st-current-pw">
              Current Password <span className="st-req">*</span>
            </label>
            <input
              id="st-current-pw"
              type="password"
              className="st-input"
              placeholder="Enter current password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              autoComplete="current-password"
              required
              data-testid="input-current-password"
            />
          </div>

          <div className="st-two-col">
            <div>
              <label className="st-label" htmlFor="st-new-pw">
                New Password <span className="st-req">*</span>
              </label>
              <input
                id="st-new-pw"
                type="password"
                className="st-input"
                placeholder="Min. 8 characters"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
                required
                data-testid="input-new-password"
              />
            </div>
            <div>
              <label className="st-label" htmlFor="st-confirm-pw">
                Confirm New Password <span className="st-req">*</span>
              </label>
              <input
                id="st-confirm-pw"
                type="password"
                className="st-input"
                placeholder="Confirm new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
                required
                data-testid="input-confirm-password"
              />
            </div>
          </div>

          {passwordError && (
            <div className="st-feedback is-error" role="alert" data-testid="password-error">
              <AlertCircle size={14} aria-hidden="true" />
              <span>{passwordError}</span>
            </div>
          )}
          {passwordSuccess && (
            <div className="st-feedback is-success" role="status" data-testid="password-success">
              <CheckCircle2 size={14} aria-hidden="true" />
              <span>{passwordSuccess}</span>
            </div>
          )}

          <div className="st-form-actions">
            <button type="button" className="st-btn" onClick={handleResetPasswordForm} data-testid="button-reset-password">
              Reset
            </button>
            <button type="submit" className="st-btn is-primary" disabled={isUpdatingPassword} data-testid="button-update-password">
              {isUpdatingPassword ? (
                <>
                  <Loader2 size={14} className="st-spin" aria-hidden="true" />
                  Updating...
                </>
              ) : (
                'Update Password'
              )}
            </button>
          </div>
        </form>

        <section className="st-card is-danger" data-testid="panel-delete-account">
          <h2 className="st-card-title is-danger">
            <Trash2 size={16} aria-hidden="true" />
            Delete account
          </h2>
          <p className="st-card-sub">
            Request permanent deletion. An admin reviews the request before your account is deactivated.
          </p>

          {deletionError && (
            <div className="st-feedback is-error" role="alert">
              <AlertCircle size={14} aria-hidden="true" />
              <span>{deletionError}</span>
            </div>
          )}

          {isLoadingDeletion ? (
            <p className="st-card-sub" style={{ marginTop: 14 }}>Checking request status...</p>
          ) : deletionRequest ? (
            <div className="st-danger-foot">
              <span className="st-danger-note" data-testid="text-deletion-pending">
                Deletion request pending admin review (submitted {new Date(deletionRequest.createdAt).toLocaleDateString()}).
              </span>
              <button
                type="button"
                className="st-btn"
                disabled={isSubmittingDeletion}
                onClick={() => void handleCancelDeletion()}
                data-testid="button-cancel-deletion"
              >
                Cancel request
              </button>
            </div>
          ) : confirmDeleteStep ? (
            <div className="st-danger-foot">
              <span className="st-danger-note">Are you sure? An admin will review and permanently deactivate your account.</span>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="st-btn"
                  disabled={isSubmittingDeletion}
                  onClick={() => setConfirmDeleteStep(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="st-btn is-danger"
                  disabled={isSubmittingDeletion}
                  onClick={() => void handleRequestDeletion()}
                  data-testid="button-confirm-deletion"
                >
                  {isSubmittingDeletion ? 'Submitting...' : 'Confirm deletion request'}
                </button>
              </div>
            </div>
          ) : (
            <div className="st-danger-foot">
              <span className="st-danger-note">This cannot be undone once an admin approves it.</span>
              <button
                type="button"
                className="st-btn is-danger"
                onClick={() => setConfirmDeleteStep(true)}
                data-testid="button-request-deletion"
              >
                Request account deletion
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
