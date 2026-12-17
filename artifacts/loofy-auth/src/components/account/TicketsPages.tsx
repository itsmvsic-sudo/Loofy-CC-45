import { type ChangeEvent, type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '@clerk/react';
import { Link, useLocation } from 'wouter';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Eye,
  ImagePlus,
  Info,
  Loader2,
  MessageSquare,
  Plus,
  Send,
  Shield,
  User,
  X,
} from 'lucide-react';

const apiBase = `${import.meta.env.BASE_URL}api`;
const TELEGRAM_URL = 'https://t.me/+7LuolzxLwjQwMGU5';
const MAX_IMAGES = 3;
const MAX_IMAGE_BYTES = Math.round(2.5 * 1024 * 1024);

type TicketAttachment = {
  name: string;
  dataUrl: string;
};

type TicketSummary = {
  id: number;
  issueType: string;
  relatedType: string;
  relatedRef: string | null;
  subject: string;
  status: 'open' | 'closed';
  messageCount: number;
  attachments: TicketAttachment[];
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

type TicketMessage = {
  id: number;
  senderRole: 'user' | 'system' | 'admin';
  body: string;
  createdAt: string;
};

const TICKET_STYLES = `
  .loofy-tickets {
    --tk-ink: #f0f1ee;
    --tk-muted: #9a9f9c;
    --tk-dim: #757c78;
    --tk-line: #282c2e;
    --tk-panel: #131517;
    --tk-panel-hi: #191c1e;
    width: 100%;
    color: var(--tk-ink);
  }
  .loofy-tickets * { box-sizing: border-box; }
  .tk-header-row {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: 14px;
    margin-bottom: 20px;
  }
  .tk-title-wrap { display: flex; align-items: center; gap: 10px; }
  .tk-back {
    display: inline-grid;
    width: 32px;
    height: 32px;
    place-items: center;
    border-radius: 8px;
    color: var(--tk-muted);
    text-decoration: none;
  }
  .tk-back:hover { background: var(--tk-panel-hi); color: var(--tk-ink); }
  .tk-title {
    margin: 0;
    color: var(--tk-ink);
    font-family: 'Manrope', sans-serif;
    font-size: 28px;
    font-weight: 750;
    letter-spacing: -.045em;
    line-height: 1.2;
  }
  .tk-subtitle { margin: 5px 0 0; color: var(--tk-muted); font-size: 14px; line-height: 1.45; }
  .tk-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  .tk-btn {
    display: inline-flex;
    min-height: 35px;
    align-items: center;
    justify-content: center;
    gap: 7px;
    border: 1px solid var(--tk-line);
    border-radius: 8px;
    background: var(--tk-panel-hi);
    padding: 0 13px;
    color: var(--tk-ink);
    font: inherit;
    font-size: 12px;
    font-weight: 650;
    text-decoration: none;
    cursor: pointer;
    transition: border-color .15s ease, background-color .15s ease;
  }
  .tk-btn:hover:not(:disabled) { border-color: #464c50; background: #222629; }
  .tk-btn.is-primary {
    border-color: #e6e7e5;
    background: #f0f1ef;
    color: #161819;
    font-weight: 700;
  }
  .tk-btn.is-primary:hover:not(:disabled) { background: #ffffff; }
  .tk-btn:disabled { opacity: .6; cursor: not-allowed; }
  .tk-card {
    border: 1px solid var(--tk-line);
    border-radius: 12px;
    background: var(--tk-panel);
    padding: 18px 20px;
  }
  .tk-card-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 14px;
  }
  .tk-card-title { margin: 0; color: var(--tk-ink); font-size: 15px; font-weight: 700; }
  .tk-card-sub { margin: 3px 0 0; color: var(--tk-muted); font-size: 12px; }
  .tk-select,
  .tk-input,
  .tk-textarea {
    width: 100%;
    border: 1px solid var(--tk-line);
    border-radius: 8px;
    background: var(--tk-panel-hi);
    color: var(--tk-ink);
    font: inherit;
    font-size: 13px;
    outline: none;
  }
  .tk-select, .tk-input { height: 39px; padding: 0 12px; }
  .tk-textarea { min-height: 108px; padding: 11px 12px; resize: vertical; line-height: 1.5; }
  .tk-select:focus, .tk-input:focus, .tk-textarea:focus { border-color: #52595d; }
  .tk-filter-select { width: auto; min-width: 128px; height: 34px; font-size: 12px; }
  .tk-table-wrap { width: 100%; overflow-x: auto; }
  .tk-table { width: 100%; border-collapse: collapse; font-size: 13px; }
  .tk-table th {
    padding: 10px 10px 11px;
    border-bottom: 1px solid var(--tk-line);
    color: var(--tk-muted);
    font-size: 12px;
    font-weight: 650;
    text-align: left;
    white-space: nowrap;
  }
  .tk-table td {
    padding: 13px 10px;
    border-bottom: 1px solid rgba(255, 255, 255, .055);
    color: var(--tk-ink);
    white-space: nowrap;
  }
  .tk-table tbody tr:last-child td { border-bottom: 0; }
  .tk-pill {
    display: inline-flex;
    align-items: center;
    border: 1px solid var(--tk-line);
    border-radius: 999px;
    background: var(--tk-panel-hi);
    padding: 2px 9px;
    color: var(--tk-ink);
    font-size: 11px;
    font-weight: 650;
  }
  .tk-pill.is-open { border-color: rgba(34, 197, 94, .35); background: rgba(34, 197, 94, .12); color: #4ade80; }
  .tk-pill.is-closed { color: var(--tk-muted); }
  .tk-meta-inline { display: inline-flex; align-items: center; gap: 6px; color: var(--tk-muted); font-size: 12px; }
  .tk-view-link {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: var(--tk-ink);
    font-size: 12px;
    font-weight: 650;
    text-decoration: none;
  }
  .tk-view-link:hover { text-decoration: underline; }
  .tk-empty { padding: 30px 12px; color: var(--tk-muted); font-size: 13px; text-align: center; }

  /* Create ticket */
  .tk-create-shell { width: min(740px, 100%); margin: 0 auto; }
  .tk-alert-danger {
    display: flex;
    align-items: flex-start;
    gap: 9px;
    margin-bottom: 12px;
    border: 1px solid rgba(239, 68, 68, .42);
    border-radius: 9px;
    background: rgba(127, 29, 29, .18);
    padding: 11px 13px;
    color: #fca5a5;
    font-size: 12px;
    line-height: 1.5;
  }
  .tk-alert-info {
    display: flex;
    align-items: flex-start;
    gap: 9px;
    margin-bottom: 16px;
    border: 1px solid var(--tk-line);
    border-radius: 9px;
    background: var(--tk-panel);
    padding: 11px 13px;
    color: var(--tk-muted);
    font-size: 12px;
    line-height: 1.5;
  }
  .tk-alert-danger svg, .tk-alert-info svg { flex: 0 0 auto; margin-top: 2px; }
  .tk-field { margin-top: 14px; }
  .tk-label { display: block; margin-bottom: 6px; color: var(--tk-ink); font-size: 12px; font-weight: 650; }
  .tk-char-count { margin: 5px 0 0; color: var(--tk-dim); font-size: 11px; }
  .tk-upload-row { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
  .tk-upload-hint { color: var(--tk-dim); font-size: 11px; }
  .tk-previews { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 10px; }
  .tk-preview-item {
    position: relative;
    width: 78px;
    height: 78px;
    border: 1px solid var(--tk-line);
    border-radius: 8px;
    overflow: hidden;
    background: var(--tk-panel-hi);
  }
  .tk-preview-item img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .tk-preview-remove {
    position: absolute;
    top: 3px;
    right: 3px;
    display: grid;
    width: 20px;
    height: 20px;
    place-items: center;
    border: 0;
    border-radius: 50%;
    background: rgba(0, 0, 0, .75);
    color: #fff;
    cursor: pointer;
  }
  .tk-form-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-top: 18px;
  }

  /* Ticket details */
  .tk-detail-grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 290px;
    gap: 16px;
    align-items: start;
  }
  .tk-detail-side { display: grid; gap: 14px; }
  .tk-convo {
    display: grid;
    gap: 14px;
    min-height: 300px;
    padding: 16px 4px 12px;
  }
  .tk-date-sep {
    justify-self: center;
    border: 1px solid var(--tk-line);
    border-radius: 999px;
    background: var(--tk-panel-hi);
    padding: 3px 11px;
    color: var(--tk-muted);
    font-size: 11px;
  }
  .tk-msg { display: flex; align-items: flex-start; gap: 10px; max-width: 82%; }
  .tk-msg.is-user { justify-self: start; }
  .tk-msg.is-staff { justify-self: end; flex-direction: row-reverse; }
  .tk-msg-avatar {
    display: grid;
    width: 30px;
    height: 30px;
    flex: 0 0 auto;
    place-items: center;
    border-radius: 50%;
    font-size: 12px;
  }
  .tk-msg-avatar.is-user { background: #2563eb; color: #fff; }
  .tk-msg-avatar.is-system { background: #262a2d; color: #cbd5e1; }
  .tk-msg-avatar.is-admin { background: #7c3aed; color: #fff; }
  .tk-msg-meta {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 4px;
    font-size: 11px;
    color: var(--tk-muted);
  }
  .tk-msg.is-staff .tk-msg-meta { justify-content: flex-end; }
  .tk-msg-bubble {
    border-radius: 10px;
    padding: 10px 13px;
    font-size: 13px;
    line-height: 1.5;
    white-space: pre-wrap;
    word-break: break-word;
  }
  .tk-msg.is-user .tk-msg-bubble { background: #2563eb; color: #ffffff; }
  .tk-msg.is-staff .tk-msg-bubble { border: 1px solid var(--tk-line); background: var(--tk-panel-hi); color: var(--tk-ink); }
  .tk-reply-form {
    display: flex;
    gap: 9px;
    margin-top: 14px;
    padding-top: 14px;
    border-top: 1px solid var(--tk-line);
  }
  .tk-info-rows { display: grid; gap: 12px; margin-top: 14px; }
  .tk-info-label { margin: 0; color: var(--tk-muted); font-size: 11px; }
  .tk-info-val { margin: 3px 0 0; color: var(--tk-ink); font-size: 13px; font-weight: 600; }
  .tk-spin { animation: tk-spin .9s linear infinite; }
  @keyframes tk-spin { to { transform: rotate(360deg); } }

  .account-light .loofy-tickets {
    --tk-ink: #1e2421;
    --tk-muted: #4c5751;
    --tk-dim: #66706a;
    --tk-line: #d6dcd8;
    --tk-panel: #fbfcfa;
    --tk-panel-hi: #f1f4f2;
  }
  .account-light .tk-btn.is-primary { border-color: #1f2522; background: #1f2522; color: #ffffff; }
  .account-light .tk-btn.is-primary:hover:not(:disabled) { background: #313935; }
  .account-light .tk-btn:hover:not(:disabled) { border-color: #b7c2bc; background: #e7ede9; }
  .account-light .tk-table td { border-bottom-color: rgba(29, 60, 44, .08); }
  .account-light .tk-alert-danger { background: #fef2f2; color: #b91c1c; }

  @media (max-width: 960px) {
    .tk-detail-grid { grid-template-columns: minmax(0, 1fr); }
  }
  @media (max-width: 540px) {
    .tk-title { font-size: 24px; }
    .tk-card { padding: 15px; }
  }
`;

export function MyTicketsPage() {
  const { getToken } = useAuth();
  const [tickets, setTickets] = useState<TicketSummary[]>([]);
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'closed'>('all');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      setIsLoading(true);
      setError('');
      try {
        const token = await getToken();
        const headers: Record<string, string> = {};
        if (token) headers.Authorization = `Bearer ${token}`;
        const res = await fetch(`${apiBase}/tickets`, { headers, credentials: 'same-origin' });
        const data = (await res.json()) as { tickets?: TicketSummary[]; error?: string };
        if (!active) return;
        if (!res.ok || !Array.isArray(data.tickets)) {
          setError(data.error || 'Could not load support tickets.');
          return;
        }
        setTickets(data.tickets);
      } catch {
        if (active) setError('Could not load support tickets.');
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [getToken]);

  const filtered = useMemo(
    () => (statusFilter === 'all' ? tickets : tickets.filter((t) => t.status === statusFilter)),
    [tickets, statusFilter],
  );

  return (
    <div className="loofy-tickets" data-testid="account-tickets-page">
      <style>{TICKET_STYLES}</style>

      <header className="tk-header-row">
        <div>
          <h1 className="tk-title" data-testid="text-tickets-title">My Support Tickets</h1>
          <p className="tk-subtitle">View and track all your support tickets</p>
        </div>
        <div className="tk-actions">
          <a href={TELEGRAM_URL} target="_blank" rel="noreferrer noopener" className="tk-btn">
            <Send size={13} aria-hidden="true" />
            Join Telegram
          </a>
          <Link href="/account/tickets/create" className="tk-btn is-primary" data-testid="button-new-ticket">
            <Plus size={14} aria-hidden="true" />
            Create Ticket
          </Link>
        </div>
      </header>

      <section className="tk-card" data-testid="panel-tickets-list">
        <div className="tk-card-head">
          <div>
            <h2 className="tk-card-title">Tickets</h2>
            <p className="tk-card-sub">
              {filtered.length} {filtered.length === 1 ? 'ticket' : 'tickets'} total
            </p>
          </div>
          <select
            className="tk-select tk-filter-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'open' | 'closed')}
            aria-label="Filter tickets by status"
            data-testid="select-ticket-status"
          >
            <option value="all">All Status</option>
            <option value="open">Open</option>
            <option value="closed">Closed</option>
          </select>
        </div>

        {error ? (
          <div className="tk-alert-danger" role="alert">
            <AlertCircle size={15} aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : (
          <div className="tk-table-wrap">
            <table className="tk-table">
              <thead>
                <tr>
                  <th>Subject</th>
                  <th>Type</th>
                  <th>Related</th>
                  <th>Status</th>
                  <th>Messages</th>
                  <th>Created</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr>
                    <td colSpan={7} className="tk-empty">Loading tickets...</td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="tk-empty" data-testid="tickets-empty">
                      No support tickets yet.
                    </td>
                  </tr>
                ) : (
                  filtered.map((t) => (
                    <tr key={t.id} data-testid={`ticket-row-${t.id}`}>
                      <td>{t.subject}</td>
                      <td><span className="tk-pill">{t.issueType}</span></td>
                      <td>{t.relatedRef || t.relatedType}</td>
                      <td>
                        <span className={`tk-pill is-${t.status}`}>
                          {t.status === 'open' ? 'Open' : 'Closed'}
                        </span>
                      </td>
                      <td>
                        <span className="tk-meta-inline">
                          <MessageSquare size={13} aria-hidden="true" />
                          {t.messageCount}
                        </span>
                      </td>
                      <td>
                        <span className="tk-meta-inline">
                          <Calendar size={13} aria-hidden="true" />
                          {new Date(t.createdAt).toLocaleString()}
                        </span>
                      </td>
                      <td>
                        <Link href={`/account/tickets/${t.id}`} className="tk-view-link" data-testid={`link-ticket-${t.id}`}>
                          <Eye size={14} aria-hidden="true" />
                          View
                        </Link>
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

export function CreateTicketPage() {
  const { getToken } = useAuth();
  const [, setLocation] = useLocation();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [issueType, setIssueType] = useState('Other');
  const [relatedType, setRelatedType] = useState('Order');
  const [relatedRef, setRelatedRef] = useState(
    () => new URLSearchParams(window.location.search).get('relatedRef') ?? '',
  );
  const [subject, setSubject] = useState(
    () => new URLSearchParams(window.location.search).get('subject') ?? '',
  );
  const [message, setMessage] = useState('');
  const [attachments, setAttachments] = useState<TicketAttachment[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    if (files.length === 0) return;
    setError('');

    const slotsLeft = MAX_IMAGES - attachments.length;
    const toProcess = files.slice(0, slotsLeft);

    for (const file of toProcess) {
      if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
        setError('Only JPEG, PNG, WEBP, or GIF images are allowed.');
        continue;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        setError('Each image must be 2.5MB or smaller.');
        continue;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setAttachments((prev) =>
            prev.length >= MAX_IMAGES ? prev : [...prev, { name: file.name, dataUrl: reader.result as string }],
          );
        }
      };
      reader.readAsDataURL(file);
    }

    event.target.value = '';
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!subject.trim() || !message.trim() || isSubmitting) return;

    setIsSubmitting(true);
    setError('');
    try {
      const token = await getToken();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch(`${apiBase}/tickets`, {
        method: 'POST',
        headers,
        credentials: 'same-origin',
        body: JSON.stringify({
          issueType,
          relatedType,
          relatedRef: relatedRef.trim() || undefined,
          subject: subject.trim(),
          message: message.trim(),
          attachments,
        }),
      });
      const data = (await res.json()) as { ticket?: TicketSummary; error?: string };
      if (!res.ok || !data.ticket) {
        setError(data.error || 'Could not create support ticket.');
        return;
      }
      setLocation(`/account/tickets/${data.ticket.id}`);
    } catch {
      setError('Network error while creating ticket.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="loofy-tickets" data-testid="account-create-ticket-page">
      <style>{TICKET_STYLES}</style>

      <header className="tk-header-row">
        <div>
          <h1 className="tk-title">Create Support Ticket</h1>
          <p className="tk-subtitle">Create a new support ticket</p>
        </div>
      </header>

      <div className="tk-create-shell">
        <div className="tk-header-row" style={{ marginBottom: 14 }}>
          <div className="tk-title-wrap">
            <Link href="/account/tickets" className="tk-back" aria-label="Back to My Support Tickets">
              <ArrowLeft size={16} aria-hidden="true" />
            </Link>
            <div>
              <h2 className="tk-title" style={{ fontSize: 22 }}>Create Support Ticket</h2>
              <p className="tk-subtitle" style={{ fontSize: 13 }}>
                Describe the issue and attach screenshots if you have proof.
              </p>
            </div>
          </div>
          <a href={TELEGRAM_URL} target="_blank" rel="noreferrer noopener" className="tk-btn">
            <Send size={13} aria-hidden="true" />
            Join Telegram
          </a>
        </div>

        <div className="tk-alert-danger" role="note">
          <AlertCircle size={15} aria-hidden="true" />
          <span>
            <strong>Important:</strong> You can only create 5 tickets in 24 hours. If you abuse this system, you will be banned immediately.
          </span>
        </div>

        <div className="tk-alert-info" role="note">
          <Info size={15} aria-hidden="true" />
          <span>
            Deposit and order issues are sent to admins for manual review. Images: JPEG / PNG / WEBP / GIF only, max 3, ~2.5MB each.
          </span>
        </div>

        <form className="tk-card" onSubmit={(e) => void handleSubmit(e)}>
          <h3 className="tk-card-title">Ticket Information</h3>
          <p className="tk-card-sub">Choose the issue type, add details, and optionally upload proof images.</p>

          <div className="tk-field">
            <label className="tk-label" htmlFor="ticket-issue-type">Issue type *</label>
            <select
              id="ticket-issue-type"
              className="tk-select"
              value={issueType}
              onChange={(e) => setIssueType(e.target.value)}
              data-testid="select-issue-type"
            >
              <option value="Deposit">Deposit</option>
              <option value="Order">Order</option>
              <option value="Account">Account / Billing</option>
              <option value="Referral">Referral / Promo</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div className="tk-field">
            <label className="tk-label" htmlFor="ticket-related-type">Related purchase</label>
            <select
              id="ticket-related-type"
              className="tk-select"
              value={relatedType}
              onChange={(e) => setRelatedType(e.target.value)}
              data-testid="select-related-type"
            >
              <option value="Order">Order</option>
              <option value="Deposit">Deposit</option>
              <option value="None">None</option>
            </select>
          </div>

          {relatedType !== 'None' && (
            <div className="tk-field">
              <label className="tk-label" htmlFor="ticket-related-ref">Order / Deposit Reference (optional)</label>
              <input
                id="ticket-related-ref"
                type="text"
                className="tk-input"
                placeholder="e.g., Order ID, Track ID, or Payment Note"
                value={relatedRef}
                onChange={(e) => setRelatedRef(e.target.value)}
                data-testid="input-related-ref"
              />
            </div>
          )}

          <div className="tk-field">
            <label className="tk-label" htmlFor="ticket-subject">Subject *</label>
            <input
              id="ticket-subject"
              type="text"
              maxLength={200}
              className="tk-input"
              placeholder="e.g., Deposit not credited"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              required
              data-testid="input-ticket-subject"
            />
            <p className="tk-char-count">{subject.length}/200 characters</p>
          </div>

          <div className="tk-field">
            <label className="tk-label" htmlFor="ticket-message">Message *</label>
            <textarea
              id="ticket-message"
              maxLength={4000}
              className="tk-textarea"
              placeholder="Describe the issue you're experiencing in detail..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              required
              data-testid="input-ticket-message"
            />
          </div>

          <div className="tk-field">
            <label className="tk-label">Proof images (optional)</label>
            <div className="tk-upload-row">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                multiple
                hidden
                onChange={handleFileChange}
              />
              <button
                type="button"
                className="tk-btn"
                disabled={attachments.length >= MAX_IMAGES}
                onClick={() => fileInputRef.current?.click()}
                data-testid="button-add-images"
              >
                <ImagePlus size={14} aria-hidden="true" />
                Add images ({attachments.length}/{MAX_IMAGES})
              </button>
              <span className="tk-upload-hint">JPEG / PNG / WEBP / GIF only · max 3 · ~2.5MB each</span>
            </div>

            {attachments.length > 0 && (
              <div className="tk-previews">
                {attachments.map((img, idx) => (
                  <div className="tk-preview-item" key={`${img.name}-${idx}`}>
                    <img src={img.dataUrl} alt={img.name} />
                    <button
                      type="button"
                      className="tk-preview-remove"
                      aria-label={`Remove ${img.name}`}
                      onClick={() => setAttachments((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {error && (
            <div className="tk-alert-danger" style={{ marginTop: 14, marginBottom: 0 }} role="alert" data-testid="ticket-create-error">
              <AlertCircle size={15} aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <div className="tk-form-foot">
            <Link href="/account/tickets" className="tk-btn">Cancel</Link>
            <button
              type="submit"
              className="tk-btn is-primary"
              disabled={!subject.trim() || !message.trim() || isSubmitting}
              data-testid="button-submit-ticket"
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={14} className="tk-spin" aria-hidden="true" />
                  Creating...
                </>
              ) : (
                'Create Ticket'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function TicketDetailsPage({ ticketId }: { ticketId: string }) {
  const { getToken } = useAuth();
  const [ticket, setTicket] = useState<TicketSummary | null>(null);
  const [messages, setMessages] = useState<TicketMessage[]>([]);
  const [replyText, setReplyText] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [error, setError] = useState('');

  const loadTicket = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const token = await getToken();
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(`${apiBase}/tickets/${encodeURIComponent(ticketId)}`, {
        headers,
        credentials: 'same-origin',
      });
      const data = (await res.json()) as {
        ticket?: TicketSummary;
        messages?: TicketMessage[];
        error?: string;
      };
      if (!res.ok || !data.ticket) {
        setError(data.error || 'Ticket not found.');
        return;
      }
      setTicket(data.ticket);
      setMessages(data.messages ?? []);
    } catch {
      setError('Could not load ticket details.');
    } finally {
      setIsLoading(false);
    }
  }, [getToken, ticketId]);

  useEffect(() => {
    void loadTicket();
  }, [loadTicket]);

  const handleSendReply = async (event: FormEvent) => {
    event.preventDefault();
    if (!replyText.trim() || !ticket || isSending) return;
    setIsSending(true);
    setError('');
    try {
      const token = await getToken();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(`${apiBase}/tickets/${ticket.id}/messages`, {
        method: 'POST',
        headers,
        credentials: 'same-origin',
        body: JSON.stringify({ message: replyText.trim() }),
      });
      const data = (await res.json()) as { message?: TicketMessage; error?: string };
      if (!res.ok || !data.message) {
        setError(data.error || 'Could not send message.');
        return;
      }
      setMessages((prev) => [...prev, data.message!]);
      setReplyText('');
    } catch {
      setError('Network error while sending message.');
    } finally {
      setIsSending(false);
    }
  };

  const handleCloseTicket = async () => {
    if (!ticket || ticket.status === 'closed' || isClosing) return;
    setIsClosing(true);
    try {
      const token = await getToken();
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(`${apiBase}/tickets/${ticket.id}/close`, {
        method: 'POST',
        headers,
        credentials: 'same-origin',
      });
      if (res.ok) {
        const data = (await res.json()) as { closedAt: string };
        setTicket((prev) => (prev ? { ...prev, status: 'closed', closedAt: data.closedAt } : prev));
      }
    } finally {
      setIsClosing(false);
    }
  };

  return (
    <div className="loofy-tickets" data-testid="account-ticket-details-page">
      <style>{TICKET_STYLES}</style>

      <header className="tk-header-row" style={{ marginBottom: 14 }}>
        <div>
          <h1 className="tk-title">Ticket Details</h1>
          <p className="tk-subtitle">View ticket details</p>
        </div>
      </header>

      {isLoading ? (
        <div className="tk-card tk-empty">Loading ticket...</div>
      ) : error && !ticket ? (
        <div className="tk-alert-danger" role="alert">
          <AlertCircle size={15} aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : ticket ? (
        <>
          <div className="tk-header-row" style={{ marginBottom: 16 }}>
            <div className="tk-title-wrap">
              <Link href="/account/tickets" className="tk-back" aria-label="Back to My Support Tickets">
                <ArrowLeft size={16} aria-hidden="true" />
              </Link>
              <div>
                <h2 className="tk-title" style={{ fontSize: 22 }} data-testid="text-ticket-subject">{ticket.subject}</h2>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 }}>
                  <span className={`tk-pill is-${ticket.status}`} data-testid="badge-ticket-status">
                    {ticket.status === 'open' ? 'Open' : 'Closed'}
                  </span>
                  <span className="tk-pill">{ticket.issueType}</span>
                </div>
              </div>
            </div>
            <div className="tk-actions">
              {ticket.status === 'open' && (
                <button
                  type="button"
                  className="tk-btn"
                  disabled={isClosing}
                  onClick={() => void handleCloseTicket()}
                  data-testid="button-close-ticket"
                >
                  {isClosing ? 'Closing...' : 'Close Ticket'}
                </button>
              )}
              <a href={TELEGRAM_URL} target="_blank" rel="noreferrer noopener" className="tk-btn">
                <Send size={13} aria-hidden="true" />
                Join Telegram
              </a>
            </div>
          </div>

          <div className="tk-detail-grid">
            <section className="tk-card" aria-label="Conversation">
              <h3 className="tk-card-title">Conversation</h3>
              <p className="tk-card-sub">
                {messages.length} {messages.length === 1 ? 'message' : 'messages'}
              </p>

              <div className="tk-convo" data-testid="ticket-conversation">
                {messages.map((msg, idx) => {
                  const dateLabel = new Date(msg.createdAt).toLocaleDateString(undefined, {
                    weekday: 'long',
                    month: 'long',
                    day: 'numeric',
                    year: 'numeric',
                  });
                  const prevDateLabel =
                    idx > 0
                      ? new Date(messages[idx - 1].createdAt).toLocaleDateString(undefined, {
                          weekday: 'long',
                          month: 'long',
                          day: 'numeric',
                          year: 'numeric',
                        })
                      : null;
                  const isUser = msg.senderRole === 'user';
                  const timeLabel = new Date(msg.createdAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  });

                  return (
                    <div key={msg.id} style={{ display: 'grid', gap: 12 }}>
                      {dateLabel !== prevDateLabel && <span className="tk-date-sep">{dateLabel}</span>}
                      <div className={`tk-msg ${isUser ? 'is-user' : 'is-staff'}`}>
                        <span className={`tk-msg-avatar is-${msg.senderRole}`} aria-hidden="true">
                          {isUser ? <User size={14} /> : <Shield size={14} />}
                        </span>
                        <div>
                          <div className="tk-msg-meta">
                            <strong>{isUser ? 'You' : msg.senderRole === 'admin' ? 'Admin' : 'System'}</strong>
                            <span>{timeLabel}</span>
                          </div>
                          <div className="tk-msg-bubble">{msg.body}</div>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {ticket.attachments.length > 0 && (
                  <div>
                    <p className="tk-info-label" style={{ marginBottom: 8 }}>Attached proof images</p>
                    <div className="tk-previews">
                      {ticket.attachments.map((att, idx) => (
                        <a
                          key={`${att.name}-${idx}`}
                          href={att.dataUrl}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="tk-preview-item"
                          title={att.name}
                        >
                          <img src={att.dataUrl} alt={att.name} />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {ticket.status === 'open' && (
                <form className="tk-reply-form" onSubmit={(e) => void handleSendReply(e)}>
                  <input
                    type="text"
                    className="tk-input"
                    placeholder="Write a reply..."
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    disabled={isSending}
                    data-testid="input-ticket-reply"
                  />
                  <button
                    type="submit"
                    className="tk-btn is-primary"
                    disabled={!replyText.trim() || isSending}
                    data-testid="button-send-reply"
                  >
                    <Send size={13} aria-hidden="true" />
                    Send
                  </button>
                </form>
              )}
            </section>

            <aside className="tk-detail-side">
              <section className="tk-card">
                <h3 className="tk-card-title">Ticket Information</h3>
                <div className="tk-info-rows">
                  <div>
                    <p className="tk-info-label">Issue Type</p>
                    <p className="tk-info-val">{ticket.issueType}</p>
                  </div>
                  <div>
                    <p className="tk-info-label">Related</p>
                    <p className="tk-info-val">{ticket.relatedType}</p>
                  </div>
                  {ticket.relatedRef && (
                    <div>
                      <p className="tk-info-label">Reference</p>
                      <p className="tk-info-val">{ticket.relatedRef}</p>
                    </div>
                  )}
                </div>
              </section>

              <section className="tk-card">
                <h3 className="tk-card-title">Ticket Details</h3>
                <div className="tk-info-rows">
                  <div>
                    <p className="tk-info-label">Created</p>
                    <p className="tk-info-val">{new Date(ticket.createdAt).toLocaleString()}</p>
                  </div>
                  <div>
                    <p className="tk-info-label">Last Updated</p>
                    <p className="tk-info-val">{new Date(ticket.updatedAt).toLocaleString()}</p>
                  </div>
                  {ticket.closedAt && (
                    <div>
                      <p className="tk-info-label">Closed</p>
                      <p className="tk-info-val">{new Date(ticket.closedAt).toLocaleString()}</p>
                    </div>
                  )}
                </div>
              </section>
            </aside>
          </div>
        </>
      ) : null}
    </div>
  );
}
