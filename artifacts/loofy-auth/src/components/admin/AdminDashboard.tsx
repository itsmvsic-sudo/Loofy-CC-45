import { useMemo, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  getGetAdminDataQueryKey,
  getGetAdminManualDepositHistoryQueryKey,
  getGetAdminUserQueryKey,
  getGetAdminUsersQueryKey,
  getGetAdminTicketQueryKey,
  getGetAccountAnnouncementsQueryKey,
  useGetAdminData,
  useGetAdminManualDepositHistory,
  useGetAdminUser,
  useGetAdminUsers,
  useGetAdminTicket,
  usePublishAnnouncement,
  useCreateAdminUserAdjustment,
  useGrantAdminUserRole,
  usePerformAdminAction,
} from '@workspace/api-client-react';
import type { AdminActionInput, AdminManualDeposit, AdminTicket } from '@workspace/api-client-react';
import {
  AlertCircle,
  Archive,
  ArrowDownToLine,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleDollarSign,
  ClipboardList,
  FileText,
  Inbox,
  Layers3,
  LoaderCircle,
  Megaphone,
  PackageOpen,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  ShieldCheck,
  Ticket,
  UserRound,
  X,
} from 'lucide-react';
import './AdminDashboard.css';

type SectionKey = 'overview' | 'support' | 'applications' | 'inventory' | 'payments' | 'orders' | 'codes' | 'users' | 'announcements';
type DepositDecisionStatus = 'approved' | 'rejected';
const DEPOSIT_HISTORY_PAGE_SIZE = 25;

const navItems: Array<{ id: SectionKey; label: string; icon: typeof Inbox }> = [
  { id: 'overview', label: 'Overview', icon: Layers3 },
  { id: 'support', label: 'Support queue', icon: Inbox },
  { id: 'applications', label: 'Applications', icon: ShieldCheck },
  { id: 'inventory', label: 'Inventory', icon: PackageOpen },
  { id: 'payments', label: 'Payments', icon: CircleDollarSign },
  { id: 'orders', label: 'Card orders', icon: ClipboardList },
  { id: 'codes', label: 'Redeem codes', icon: Ticket },
  { id: 'users', label: 'User accounts', icon: UserRound },
  { id: 'announcements', label: 'Announcements', icon: Megaphone },
];

const money = (amount: number) => `$${Number(amount || 0).toFixed(2)}`;
const dateLabel = (value: string) => new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const statusTone = (status: string) => status.toLowerCase().replace(/[^a-z]+/g, '-');
const readableStatus = (status: string) => status.replace(/[_-]/g, ' ');
const manualMethodLabel = (method: string) => ({
  cashapp: 'Cash App',
  chime: 'Chime',
  applepay: 'Apple Pay',
  zelle: 'Zelle',
}[method] ?? method);

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  if (error && typeof error === 'object' && 'error' in error && typeof error.error === 'string') return error.error;
  return 'The request could not be completed. Please try again.';
}

function EmptyState({ title, detail }: { title: string; detail: string }) {
  return <div className="loofy-empty"><span className="loofy-empty-mark"><Archive size={17} /></span><strong>{title}</strong><p>{detail}</p></div>;
}

function SkeletonRows() {
  return <div className="loofy-skeleton-list" aria-label="Loading dashboard data">{[0, 1, 2].map((row) => <div className="loofy-skeleton-row" key={row}><i /><span /><span /><b /></div>)}</div>;
}

export function AdminDashboard() {
  const queryClient = useQueryClient();
  const dataQuery = useGetAdminData();
  const action = usePerformAdminAction();
  const adjustmentAction = useCreateAdminUserAdjustment();
  const grantAdminAction = useGrantAdminUserRole();
  const announcementAction = usePublishAnnouncement();
  const [section, setSection] = useState<SectionKey>('overview');
  const [search, setSearch] = useState('');
  const [userSearchDraft, setUserSearchDraft] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const [userPage, setUserPage] = useState(1);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [adjustmentDirection, setAdjustmentDirection] = useState<'credit' | 'debit'>('credit');
  const [adjustmentAmount, setAdjustmentAmount] = useState('');
  const [adjustmentReason, setAdjustmentReason] = useState('');
  const [selectedTicket, setSelectedTicket] = useState<AdminTicket | null>(null);
  const [reply, setReply] = useState('');
  const [toast, setToast] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [baseName, setBaseName] = useState('');
  const [baseDescription, setBaseDescription] = useState('');
  const [basePrice, setBasePrice] = useState('0.60');
  const [selectedBase, setSelectedBase] = useState('');
  const [serialText, setSerialText] = useState('');
  const [serialError, setSerialError] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  const [cashapp, setCashapp] = useState<string | null>(null);
  const [chime, setChime] = useState<string | null>(null);
  const [applepay, setApplepay] = useState<string | null>(null);
  const [zelle, setZelle] = useState<string | null>(null);
  const [minAmountUsd, setMinAmountUsd] = useState<string | null>(null);
  const [depositHistoryStatus, setDepositHistoryStatus] = useState<DepositDecisionStatus>('approved');
  const [depositHistoryPage, setDepositHistoryPage] = useState(0);
  const [codeAmount, setCodeAmount] = useState('');
  const [codeCount, setCodeCount] = useState('1');
  const [codeExpiry, setCodeExpiry] = useState('');
  const [announcementTitle, setAnnouncementTitle] = useState('');
  const [announcementMessage, setAnnouncementMessage] = useState('');

  const userParams = useMemo(
    () => ({ page: userPage, pageSize: 10, ...(userSearch ? { query: userSearch } : {}) }),
    [userPage, userSearch],
  );
  const ticketId = selectedTicket?.id ?? 0;
  const ticketQuery = useGetAdminTicket(ticketId, {
    query: { enabled: Boolean(selectedTicket), queryKey: getGetAdminTicketQueryKey(ticketId) },
  });
  const depositHistoryQuery = useGetAdminManualDepositHistory(
    {
      status: depositHistoryStatus,
      limit: DEPOSIT_HISTORY_PAGE_SIZE,
      offset: depositHistoryPage * DEPOSIT_HISTORY_PAGE_SIZE,
    },
    { query: { enabled: section === 'payments' } },
  );
  const usersQuery = useGetAdminUsers(userParams, {
    query: { enabled: section === 'users', queryKey: getGetAdminUsersQueryKey(userParams) },
  });
  const selectedUserQuery = useGetAdminUser(selectedUserId ?? '', {
    query: {
      enabled: Boolean(selectedUserId) && section === 'users',
      queryKey: getGetAdminUserQueryKey(selectedUserId ?? ''),
    },
  });
  const data = dataQuery.data;
  const serialLines = useMemo(() => serialText.split(/\r?\n/).map((line) => line.trim()).filter(Boolean), [serialText]);
  const duplicateCount = useMemo(() => {
    const normalized = serialLines.map((line) => line.toLowerCase());
    return normalized.length - new Set(normalized).size;
  }, [serialLines]);
  const invalidCount = useMemo(() => serialLines.filter((line) => line.length > 500 || /[\u0000-\u001f]/.test(line)).length, [serialLines]);
  const validSerials = useMemo(() => {
    const seen = new Set<string>();
    return serialLines.filter((line) => {
      const key = line.toLowerCase();
      if (line.length > 500 || /[\u0000-\u001f]/.test(line) || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [serialLines]);

  const runAction = async (input: AdminActionInput, successText?: string) => {
    setToast(null);
    try {
      const result = await action.mutateAsync({ data: input });
      if (!result.ok) throw new Error(result.message || 'The action was not accepted.');
      await queryClient.invalidateQueries({ queryKey: getGetAdminDataQueryKey() });
      if (input.action === 'review_manual_deposit') {
        await queryClient.invalidateQueries({ queryKey: getGetAdminManualDepositHistoryQueryKey() });
      }
      if (selectedTicket) await queryClient.invalidateQueries({ queryKey: getGetAdminTicketQueryKey(selectedTicket.id) });
      setToast({ tone: 'success', text: result.message || successText || 'Changes saved.' });
      return result;
    } catch (error) {
      setToast({ tone: 'error', text: errorMessage(error) });
      return null;
    }
  };

  const visibleTickets = useMemo(() => {
    const rows = data?.tickets ?? [];
    const term = search.trim().toLowerCase();
    return rows.filter((row) => !term || [row.subject, row.userId, row.issueType, row.status, row.relatedRef ?? ''].some((value) => value.toLowerCase().includes(term)));
  }, [data?.tickets, search]);
  const visibleOrders = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (data?.orders ?? []).filter((row) => !term || [row.orderCode, row.userId, row.cardName, row.brand, row.status].some((value) => value.toLowerCase().includes(term)));
  }, [data?.orders, search]);

  const submitBase = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!baseName.trim()) return;
    const done = await runAction({ action: 'create_base', name: baseName.trim(), description: baseDescription.trim(), priceUsd: Number(basePrice) });
    if (done) { setBaseName(''); setBaseDescription(''); setBasePrice('0.60'); }
  };
  const submitSerials = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSerialError('');
    if (!selectedBase) { setSerialError('Choose a base before adding serials.'); return; }
    if (!validSerials.length) { setSerialError('Add at least one valid serial number.'); return; }
    const done = await runAction({ action: 'bulk_add_cards', base: selectedBase, serials: validSerials, priceUsd: Number(basePrice) });
    if (done) { setSerialText(''); if (fileInput.current) fileInput.current.value = ''; }
  };
  const submitSettings = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const done = await runAction({
      action: 'update_settings',
      cashapp: cashapp ?? data?.settings.cashapp ?? '',
      chime: chime ?? data?.settings.chime ?? '',
      applepay: applepay ?? data?.settings.applepay ?? '',
      zelle: zelle ?? data?.settings.zelle ?? '',
      minAmountUsd: Number(minAmountUsd ?? data?.settings.minAmountUsd),
    });
    if (done) { setCashapp(null); setChime(null); setApplepay(null); setZelle(null); setMinAmountUsd(null); }
  };
  const reviewManualDeposit = (request: AdminManualDeposit, status: 'approved' | 'rejected') => {
    void runAction({ action: 'review_manual_deposit', id: request.id, status });
  };
  const submitCodes = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const amountUsd = Number(codeAmount);
    const count = Number(codeCount);
    const expiresInDays = codeExpiry ? Number(codeExpiry) : undefined;
    if (!Number.isFinite(amountUsd) || amountUsd <= 0 || !Number.isInteger(count) || count < 1 || count > 100) {
      setToast({ tone: 'error', text: 'Enter a positive amount and a code quantity from 1 to 100.' });
      return;
    }
    const done = await runAction({ action: 'create_redeem_codes', amountUsd, count, ...(expiresInDays ? { expiresInDays } : {}) });
    if (done) { setCodeAmount(''); setCodeCount('1'); setCodeExpiry(''); }
  };
  const submitAnnouncement = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const title = announcementTitle.trim();
    const message = announcementMessage.trim();
    if (!title || !message) {
      setToast({ tone: 'error', text: 'Enter both a title and a message before publishing.' });
      return;
    }
    setToast(null);
    try {
      await announcementAction.mutateAsync({ data: { title, message } });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: getGetAdminDataQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getGetAccountAnnouncementsQueryKey() }),
      ]);
      setAnnouncementTitle('');
      setAnnouncementMessage('');
      setToast({ tone: 'success', text: 'Announcement published to account dashboards.' });
    } catch (error) {
      setToast({ tone: 'error', text: errorMessage(error) });
    }
  };
  const submitUserAdjustment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const amountUsd = Number(adjustmentAmount);
    if (!selectedUserId || !adjustmentReason.trim() || !Number.isFinite(amountUsd) || amountUsd <= 0) {
      setToast({ tone: 'error', text: 'Enter a positive amount and a reason for the balance adjustment.' });
      return;
    }
    setToast(null);
    try {
      const result = await adjustmentAction.mutateAsync({
        userId: selectedUserId,
        data: {
          direction: adjustmentDirection,
          amountUsd,
          reason: adjustmentReason.trim(),
        },
      });
      if (!result.ok) throw new Error(result.message || 'The adjustment was not accepted.');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: getGetAdminUserQueryKey(selectedUserId) }),
        queryClient.invalidateQueries({ queryKey: getGetAdminUsersQueryKey() }),
      ]);
      setToast({ tone: 'success', text: result.message });
      setAdjustmentAmount('');
      setAdjustmentReason('');
    } catch (error) {
      setToast({ tone: 'error', text: errorMessage(error) });
    }
  };
  const grantAdmin = async () => {
    if (!selectedUserId) return;
    setToast(null);
    try {
      const result = await grantAdminAction.mutateAsync({ userId: selectedUserId });
      if (!result.ok) throw new Error(result.message || 'Admin access was not granted.');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: getGetAdminUserQueryKey(selectedUserId) }),
        queryClient.invalidateQueries({ queryKey: getGetAdminUsersQueryKey() }),
      ]);
      setToast({ tone: 'success', text: result.message });
    } catch (error) {
      setToast({ tone: 'error', text: errorMessage(error) });
    }
  };

  if (dataQuery.isLoading) return <div className="loofy-admin"><div className="loofy-admin-loading"><div className="loofy-heading-skeleton" /><div className="loofy-metrics-skeleton">{[0, 1, 2, 3].map((i) => <div key={i} />)}</div><SkeletonRows /></div></div>;
  if (dataQuery.isError || !data) return <div className="loofy-admin"><div className="loofy-load-error"><AlertCircle size={19} /><div><strong>Dashboard data unavailable</strong><p>{errorMessage(dataQuery.error)}</p><button type="button" className="loofy-button" onClick={() => void dataQuery.refetch()}><RefreshCw size={14} /> Retry loading</button></div></div></div>;

  const renderTickets = () => <section className="loofy-panel">
    <div className="loofy-panel-heading"><div><span className="loofy-overline">Customer care</span><h2>Support queue</h2><p>Review the conversation before replying or changing a ticket’s state.</p></div><div className="loofy-heading-count">{visibleTickets.length} <span>tickets</span></div></div>
    <div className="loofy-toolbar"><label className="loofy-search"><Search size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search ticket, customer, or issue" aria-label="Search tickets" data-testid="search-tickets" /></label></div>
    {visibleTickets.length ? <div className="loofy-table-wrap"><table><thead><tr><th>Ticket</th><th>Customer</th><th>Category</th><th>Updated</th><th>Status</th><th /></tr></thead><tbody>{visibleTickets.map((ticket) => <tr key={ticket.id} data-testid={`row-ticket-${ticket.id}`}><td><button className="loofy-row-link" onClick={() => { setSelectedTicket(ticket); setReply(''); }} data-testid={`open-ticket-${ticket.id}`}><strong>{ticket.subject}</strong><small>#{ticket.id} · {ticket.messageCount} messages{ticket.attachmentsCount ? ` · ${ticket.attachmentsCount} attachment${ticket.attachmentsCount === 1 ? '' : 's'}` : ''}</small></button></td><td className="loofy-mono">{ticket.userId}</td><td><span className="loofy-subtle">{ticket.issueType}</span></td><td className="loofy-subtle">{dateLabel(ticket.updatedAt)}</td><td><StatusPill status={ticket.status} /></td><td><ChevronRight size={15} className="loofy-muted-icon" /></td></tr>)}</tbody></table></div> : <EmptyState title="Queue is clear" detail="No support tickets match this view." />}
  </section>;

  const renderDepositHistory = () => {
    const history = depositHistoryQuery.data;
    const pageCount = Math.max(1, Math.ceil((history?.total ?? 0) / DEPOSIT_HISTORY_PAGE_SIZE));
    const offset = depositHistoryPage * DEPOSIT_HISTORY_PAGE_SIZE;

    return <section className="loofy-panel">
      <PanelTitle
        eyebrow="Audit trail"
        title="Deposit decision history"
        detail="Approved and rejected requests are read-only here. Reviewer IDs and decision times are retained for audit."
        count={`${history?.total ?? 0} ${depositHistoryStatus} decisions`}
      />
      <div className="loofy-history-toolbar">
        <div className="loofy-decision-tabs" role="group" aria-label="Deposit decision status">
          <button
            type="button"
            aria-pressed={depositHistoryStatus === 'approved'}
            className={`loofy-button loofy-button-small ${depositHistoryStatus === 'approved' ? 'loofy-button-primary' : ''}`}
            onClick={() => { setDepositHistoryStatus('approved'); setDepositHistoryPage(0); }}
            data-testid="admin-deposit-history-approved"
          >
            Approved
          </button>
          <button
            type="button"
            aria-pressed={depositHistoryStatus === 'rejected'}
            className={`loofy-button loofy-button-small ${depositHistoryStatus === 'rejected' ? 'loofy-button-primary' : ''}`}
            onClick={() => { setDepositHistoryStatus('rejected'); setDepositHistoryPage(0); }}
            data-testid="admin-deposit-history-rejected"
          >
            Rejected
          </button>
        </div>
        <button
          type="button"
          className="loofy-button loofy-button-small loofy-button-quiet"
          onClick={() => void depositHistoryQuery.refetch()}
          disabled={depositHistoryQuery.isFetching}
          data-testid="refresh-deposit-history"
        >
          <RefreshCw size={13} className={depositHistoryQuery.isFetching ? 'loofy-spin' : ''} />
          Refresh history
        </button>
      </div>
      {depositHistoryQuery.isLoading ? <SkeletonRows /> : depositHistoryQuery.isError || !history ? (
        <div className="loofy-detail-error" role="alert">
          <AlertCircle size={17} />
          <span>Could not load deposit history: {errorMessage(depositHistoryQuery.error)}</span>
          <button type="button" className="loofy-text-button" onClick={() => void depositHistoryQuery.refetch()}>Retry</button>
        </div>
      ) : history.items.length ? <>
        <div className="loofy-table-wrap">
          <table>
            <thead><tr><th>Customer</th><th>Method</th><th>Amount</th><th>Reference</th><th>Paid to</th><th>Submitted</th><th>Reviewed by</th><th>Decision time</th><th>Status</th></tr></thead>
            <tbody>{history.items.map((request) => <tr key={request.id} data-testid={`row-deposit-history-${request.id}`}>
              <td className="loofy-mono">{request.userId}<small>Request #{request.id}</small></td>
              <td>{manualMethodLabel(request.method)}</td>
              <td className="loofy-amount">{money(request.amountUsd)}</td>
              <td className="loofy-code-value">{request.note}</td>
              <td className="loofy-subtle">{request.recipient}</td>
              <td className="loofy-subtle">{dateLabel(request.createdAt)}</td>
              <td className="loofy-mono" data-testid={`text-deposit-reviewer-${request.id}`}>{request.reviewedBy || <span className="loofy-subtle">Unknown reviewer</span>}</td>
              <td className="loofy-subtle" data-testid={`text-deposit-reviewed-at-${request.id}`}>{dateLabel(request.reviewedAt)}</td>
              <td><StatusPill status={request.status} /></td>
            </tr>)}</tbody>
          </table>
        </div>
        <div className="loofy-history-pagination">
          <span>Page {depositHistoryPage + 1} of {pageCount}</span>
          <div className="loofy-row-actions">
            <button
              type="button"
              className="loofy-button loofy-button-small"
              disabled={depositHistoryPage === 0 || depositHistoryQuery.isFetching}
              onClick={() => setDepositHistoryPage((page) => Math.max(0, page - 1))}
              data-testid="deposit-history-previous"
            >
              Previous
            </button>
            <button
              type="button"
              className="loofy-button loofy-button-small"
              disabled={offset + DEPOSIT_HISTORY_PAGE_SIZE >= history.total || depositHistoryQuery.isFetching}
              onClick={() => setDepositHistoryPage((page) => page + 1)}
              data-testid="deposit-history-next"
            >
              Next
            </button>
          </div>
        </div>
      </> : <EmptyState
        title={`No ${depositHistoryStatus} decisions`}
        detail={`Decided ${depositHistoryStatus} manual deposit requests will appear here.`}
      />}
    </section>;
  };

  return <div className="loofy-admin page-enter">
    <header className="loofy-admin-header">
      <div><div className="loofy-overline"><span className="loofy-live-dot" /> Loofy operations <span className="loofy-slash">/</span> Staff console</div><h1>Operations desk</h1><p>Resolve customer issues and keep the marketplace in good order.</p></div>
      <button type="button" className="loofy-button loofy-button-quiet" onClick={() => void dataQuery.refetch()} disabled={dataQuery.isFetching} data-testid="refresh-admin-data"><RefreshCw size={14} className={dataQuery.isFetching ? 'loofy-spin' : ''} /> Refresh data</button>
    </header>
    {toast && <div className={`loofy-toast ${toast.tone}`} role={toast.tone === 'error' ? 'alert' : 'status'}><span>{toast.tone === 'error' ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}</span><p>{toast.text}</p><button type="button" onClick={() => setToast(null)} aria-label="Dismiss notice"><X size={15} /></button></div>}
    <div className="loofy-admin-layout">
        <nav className="loofy-admin-nav" aria-label="Admin sections">{navItems.map(({ id, label, icon: Icon }) => <button type="button" key={id} className={`loofy-nav-item ${section === id ? 'active' : ''}`} onClick={() => { setSection(id); setSearch(''); }} data-testid={`admin-nav-${id}`}><Icon size={16} /><span>{label}</span>{id === 'support' && data.stats.openTickets > 0 && <b>{data.stats.openTickets}</b>}</button>)}
        <div className="loofy-nav-foot"><span className="loofy-nav-foot-icon"><Settings2 size={15} /></span><span><strong>Staff workspace</strong><small>Changes apply immediately</small></span></div>
      </nav>
      <main className="loofy-admin-main">
        {section === 'overview' && <>
          <div className="loofy-section-title"><div><span className="loofy-overline">At a glance</span><h2>Today’s workload</h2></div><span className="loofy-updated">Live account data</span></div>
          <div className="loofy-stat-grid">
            <StatCard label="Open tickets" value={data.stats.openTickets} hint="Customer conversations" accent="mint" icon={<Inbox size={16} />} onClick={() => setSection('support')} />
            <StatCard label="Pending applications" value={data.stats.pendingApplications} hint="Seller / reseller review" accent="amber" icon={<ShieldCheck size={16} />} onClick={() => setSection('applications')} />
            <StatCard label="Available cards" value={data.stats.availableCards.toLocaleString()} hint="Ready for purchase" accent="blue" icon={<PackageOpen size={16} />} onClick={() => setSection('inventory')} />
            <StatCard label="Order revenue" value={money(data.stats.orderRevenueUsd)} hint={`${data.stats.orders.toLocaleString()} total orders`} accent="mint" icon={<CircleDollarSign size={16} />} onClick={() => setSection('orders')} />
          </div>
          <div className="loofy-overview-grid"><div className="loofy-panel loofy-overview-support"><div className="loofy-panel-heading compact"><div><span className="loofy-overline">Needs attention</span><h2>Latest tickets</h2></div><button type="button" className="loofy-text-button" onClick={() => setSection('support')}>View queue <ChevronRight size={14} /></button></div>{data.tickets.slice(0, 5).length ? <div className="loofy-compact-list">{data.tickets.slice(0, 5).map((ticket) => <button type="button" className="loofy-compact-row" key={ticket.id} onClick={() => { setSelectedTicket(ticket); setReply(''); }}><span className="loofy-compact-symbol"><FileText size={15} /></span><span className="loofy-compact-copy"><strong>{ticket.subject}</strong><small>#{ticket.id} · {ticket.issueType} · {dateLabel(ticket.updatedAt)}</small></span><StatusPill status={ticket.status} /></button>)}</div> : <EmptyState title="No open conversations" detail="New customer tickets will appear here." />}</div>
            <div className="loofy-panel loofy-review-panel"><span className="loofy-overline">Application desk</span><h2>Seller access</h2><p className="loofy-review-number">{data.stats.pendingApplications.toString().padStart(2, '0')} <span>awaiting review</span></p><p>Check each application’s role and message before recording a decision.</p><button type="button" className="loofy-button loofy-button-primary" onClick={() => setSection('applications')}>Review applications <ChevronRight size={15} /></button></div>
          </div>
            <div className="loofy-overview-bottom"><div className="loofy-panel loofy-mini-panel"><span className="loofy-overline">Inventory</span><strong>{data.bases.length} active bases</strong><p>{data.stats.availableCards.toLocaleString()} cards available across the catalog.</p><button className="loofy-text-button" onClick={() => setSection('inventory')}>Manage inventory <ChevronRight size={14} /></button></div><div className="loofy-panel loofy-mini-panel"><span className="loofy-overline">Code ledger</span><strong>{data.stats.unusedRedeemCodes.toLocaleString()} unused codes</strong><p>Create, inspect, or revoke redeem codes from the ledger.</p><button className="loofy-text-button" onClick={() => setSection('codes')}>Open code ledger <ChevronRight size={14} /></button></div><div className="loofy-panel loofy-mini-panel"><span className="loofy-overline">Deposit settings</span><strong>Apple Pay, Zelle & more</strong><p>Manage recipient details, minimum amounts, and pending transfer decisions.</p><button className="loofy-text-button" onClick={() => setSection('payments')}>Manage deposit settings <ChevronRight size={14} /></button></div></div>
        </>}
        {section === 'support' && <>{renderTickets()}</>}
        {section === 'announcements' && <div className="loofy-stack">
          <section className="loofy-panel">
            <PanelTitle eyebrow="Account updates" title="Publish an announcement" detail="Publishing makes this notice visible on every customer’s account dashboard immediately." />
            <form className="loofy-form-card loofy-announcement-form" onSubmit={submitAnnouncement}>
              <label>Title<input value={announcementTitle} onChange={(event) => setAnnouncementTitle(event.target.value)} maxLength={120} required placeholder="A short announcement title" data-testid="input-announcement-title" /></label>
              <label>Message<textarea value={announcementMessage} onChange={(event) => setAnnouncementMessage(event.target.value)} maxLength={3000} rows={5} required placeholder="Write the notice customers should see" data-testid="input-announcement-message" /></label>
              <div className="loofy-announcement-submit"><span>Published notices cannot be edited or removed.</span><button type="submit" className="loofy-button loofy-button-primary" disabled={announcementAction.isPending || !announcementTitle.trim() || !announcementMessage.trim()} data-testid="publish-announcement">{announcementAction.isPending ? <LoaderCircle size={14} className="loofy-spin" /> : <Megaphone size={14} />} Publish announcement</button></div>
            </form>
          </section>
          <section className="loofy-panel">
            <PanelTitle eyebrow="Customer-facing notices" title="Published announcements" detail="The newest announcements appear first on account dashboards." count={`${data.announcements.length} published`} />
            {data.announcements.length ? <div className="loofy-announcement-list" data-testid="admin-announcement-list">{data.announcements.map((announcement) => <article className="loofy-announcement-card" key={announcement.id} data-testid={`admin-announcement-${announcement.id}`}>
              <div className="loofy-announcement-card-heading"><h3>{announcement.title}</h3><time>{dateLabel(announcement.publishedAt)}</time></div>
              <p>{announcement.message}</p>
              <small>Published by {announcement.createdBy}</small>
            </article>)}</div> : <EmptyState title="No announcements published" detail="Publish a notice above to share it on customer dashboards." />}
          </section>
        </div>}
        {section === 'applications' && <section className="loofy-panel"><PanelTitle eyebrow="Access control" title="Seller & reseller applications" detail="Approve or reject an application after reviewing the applicant’s message." count={`${data.applications.length} records`} />{data.applications.length ? <div className="loofy-table-wrap"><table><thead><tr><th>Applicant</th><th>Requested role</th><th>Message</th><th>Submitted</th><th>Status</th><th>Decision</th></tr></thead><tbody>{data.applications.map((app) => <tr key={app.id} data-testid={`row-application-${app.id}`}><td className="loofy-mono">{app.userId}<small>Application #{app.id}</small></td><td><span className="loofy-role-tag">{app.role}</span></td><td className="loofy-message-cell">{app.message || <span className="loofy-subtle">No message provided</span>}</td><td className="loofy-subtle">{dateLabel(app.createdAt)}</td><td><StatusPill status={app.status} /></td><td><div className="loofy-row-actions"><button className="loofy-button loofy-button-small loofy-button-primary" disabled={action.isPending || app.status.toLowerCase() !== 'pending'} onClick={() => void runAction({ action: 'review_application', id: app.id, status: 'approved' })}><Check size={13} /> Approve</button><button className="loofy-button loofy-button-small loofy-button-danger" disabled={action.isPending || app.status.toLowerCase() !== 'pending'} onClick={() => void runAction({ action: 'review_application', id: app.id, status: 'rejected' })}><X size={13} /> Reject</button></div></td></tr>)}</tbody></table></div> : <EmptyState title="No applications yet" detail="Seller and reseller applications will be listed here." />}</section>}
        {section === 'inventory' && <div className="loofy-stack"><section className="loofy-panel"><PanelTitle eyebrow="Card catalog" title="Bases & serial inventory" detail="Create a base, then add serials in bulk. Import accepts plain text or CSV files." count={`${data.stats.availableCards.toLocaleString()} available`} /><div className="loofy-inventory-grid"><form className="loofy-form-card" onSubmit={submitBase}><h3><Plus size={15} /> Create a base</h3><label>Base name<input value={baseName} onChange={(event) => setBaseName(event.target.value)} maxLength={80} required placeholder="e.g. General purpose" data-testid="input-base-name" /></label><label>Description<textarea value={baseDescription} onChange={(event) => setBaseDescription(event.target.value)} maxLength={500} rows={2} placeholder="Short internal description" data-testid="input-base-description" /></label><label>Default card price<input type="number" min="0.01" max="10000" step="0.01" value={basePrice} onChange={(event) => setBasePrice(event.target.value)} required data-testid="input-card-price" /></label><button className="loofy-button loofy-button-primary" disabled={action.isPending} type="submit"><Plus size={14} /> Create base</button></form>
            <form className="loofy-form-card loofy-bulk-card" onSubmit={submitSerials}><h3><ArrowDownToLine size={15} /> Bulk add serials</h3><label>Selected base<select value={selectedBase} onChange={(event) => setSelectedBase(event.target.value)} required data-testid="select-card-base"><option value="">Choose a base</option>{data.bases.map((base) => <option key={base.id} value={base.name}>{base.name}</option>)}</select></label><div className="loofy-inline-fields"><label>Per-card price<input type="number" min="0.01" max="10000" step="0.01" value={basePrice} onChange={(event) => setBasePrice(event.target.value)} data-testid="input-bulk-price" /></label><label className="loofy-file-label">Import .txt / .csv<input ref={fileInput} type="file" accept=".txt,.csv,text/plain,text/csv" onChange={async (event) => { const file = event.target.files?.[0]; if (file) setSerialText(await file.text()); }} data-testid="input-serial-file" /></label></div><label>Serials <span className="loofy-label-note">one item per line</span><textarea className="loofy-serial-textarea" value={serialText} onChange={(event) => setSerialText(event.target.value)} rows={5} placeholder={'Serial number 1\\nSerial number 2'} data-testid="textarea-serials" /></label><div className="loofy-parse-summary"><span>{serialLines.length} lines</span><span className="good">{validSerials.length} valid</span><span className={duplicateCount ? 'warn' : ''}>{duplicateCount} duplicates</span><span className={invalidCount ? 'bad' : ''}>{invalidCount} invalid</span></div>{serialError && <p className="loofy-inline-error" role="alert">{serialError}</p>}<button className="loofy-button loofy-button-primary" disabled={action.isPending || !validSerials.length} type="submit"><ArrowDownToLine size={14} /> Add {validSerials.length} serials</button></form></div></section>
          <section className="loofy-panel"><PanelTitle eyebrow="Base directory" title="Configured bases" detail="Per-base availability and pricing." count={`${data.bases.length} bases`} />{data.bases.length ? <div className="loofy-base-grid">{data.bases.map((base) => <article className="loofy-base-card" key={base.id} data-testid={`base-card-${base.id}`}><div className="loofy-base-top"><span className="loofy-base-icon"><PackageOpen size={16} /></span><span className="loofy-base-price">{money(base.defaultPriceUsd)}</span></div><h3>{base.name}</h3><p>{base.description || 'No description'}</p><div className="loofy-base-metrics"><span><b>{base.availableCount}</b> available</span><span><b>{base.cardCount}</b> total cards</span></div></article>)}</div> : <EmptyState title="No bases configured" detail="Create a base above before importing card serials." />}</section>
          <section className="loofy-panel"><PanelTitle eyebrow="Stock ledger" title="Serial inventory" detail="Individual serials and availability by base." count={`${data.cards.length} records`} />{data.cards.length ? <div className="loofy-table-wrap"><table><thead><tr><th>Serial</th><th>Base</th><th>Price</th><th>Status</th><th>Added</th><th /></tr></thead><tbody>{data.cards.map((card) => <tr key={card.id} data-testid={`row-card-${card.id}`}><td className="loofy-mono">{card.serial}</td><td>{card.base}</td><td>{money(card.priceUsd)}</td><td><StatusPill status={card.status} /></td><td className="loofy-subtle">{dateLabel(card.createdAt)}</td><td><button type="button" className="loofy-icon-button danger" title="Delete card" aria-label={`Delete card ${card.serial}`} disabled={action.isPending} onClick={() => { if (window.confirm(`Delete card serial “${card.serial}”? This cannot be undone.`)) void runAction({ action: 'delete_card', id: card.id }); }} data-testid={`delete-card-${card.id}`}><X size={14} /></button></td></tr>)}</tbody></table></div> : <EmptyState title="Inventory is empty" detail="Add serials using the bulk import form above." />}</section></div>}
         {section === 'payments' && <div className="loofy-stack">
           <section className="loofy-panel">
             <PanelTitle eyebrow="Deposit setup" title="Recipient details & minimum" detail="Customers see these payment instructions. Manual transfers are credited only after admin approval." />
             <form className="loofy-settings-form" onSubmit={submitSettings}>
               <label>Cash App recipient<input value={cashapp ?? data.settings.cashapp} onChange={(event) => setCashapp(event.target.value)} maxLength={255} placeholder="$cashtag" data-testid="input-cashapp-recipient" /></label>
               <label>Chime recipient<input value={chime ?? data.settings.chime} onChange={(event) => setChime(event.target.value)} maxLength={255} placeholder="Chime recipient details" data-testid="input-chime-recipient" /></label>
               <label>Apple Pay recipient<input value={applepay ?? data.settings.applepay} onChange={(event) => setApplepay(event.target.value)} maxLength={255} placeholder="Phone number or Apple Pay details" data-testid="input-applepay-recipient" /></label>
               <label>Zelle recipient<input value={zelle ?? data.settings.zelle} onChange={(event) => setZelle(event.target.value)} maxLength={255} placeholder="Email address or phone number" data-testid="input-zelle-recipient" /></label>
               <label>Minimum deposit (USD)<input type="number" min="0.01" max="10000" step="0.01" value={minAmountUsd ?? data.settings.minAmountUsd} onChange={(event) => setMinAmountUsd(event.target.value)} required data-testid="input-minimum-deposit" /></label>
               <button type="submit" className="loofy-button loofy-button-primary" disabled={action.isPending}><Check size={14} /> Save deposit settings</button>
             </form>
           </section>
           <section className="loofy-panel">
             <PanelTitle eyebrow="Manual transfer review" title="Pending deposit requests" detail="Approve only payments you have verified. Each request can be decided once." count={`${data.manualRequests.length} pending`} />
             {data.manualRequests.length ? <div className="loofy-table-wrap"><table>
               <thead><tr><th>Customer</th><th>Method</th><th>Amount</th><th>Payment reference</th><th>Submitted</th><th>Decision</th></tr></thead>
               <tbody>{data.manualRequests.map((request) => <tr key={request.id} data-testid={`row-manual-deposit-${request.id}`}>
                 <td className="loofy-mono">{request.userId}<small>Request #{request.id}</small></td>
                 <td>{manualMethodLabel(request.method)}</td>
                 <td className="loofy-amount">{money(request.amountUsd)}</td>
                 <td className="loofy-code-value">{request.note}</td>
                 <td className="loofy-subtle">{dateLabel(request.createdAt)}</td>
                 <td><div className="loofy-row-actions">
                   <button className="loofy-button loofy-button-small loofy-button-primary" disabled={action.isPending || request.status !== 'pending'} onClick={() => reviewManualDeposit(request, 'approved')} data-testid={`approve-manual-deposit-${request.id}`}><Check size={13} /> Approve</button>
                   <button className="loofy-button loofy-button-small loofy-button-danger" disabled={action.isPending || request.status !== 'pending'} onClick={() => reviewManualDeposit(request, 'rejected')} data-testid={`reject-manual-deposit-${request.id}`}><X size={13} /> Reject</button>
                 </div></td>
               </tr>)}</tbody>
             </table></div> : <EmptyState title="No pending requests" detail="New manual deposit requests will appear here for review." />}
             </section>
           {renderDepositHistory()}
         </div>}
        {section === 'orders' && <section className="loofy-panel"><PanelTitle eyebrow="Commerce" title="Card orders" detail="Review fulfilled and in-progress orders, amounts, and customer references." count={`${visibleOrders.length} orders`} /><div className="loofy-toolbar"><label className="loofy-search"><Search size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search order, customer, or card" aria-label="Search orders" data-testid="search-orders" /></label></div>{visibleOrders.length ? <div className="loofy-table-wrap"><table><thead><tr><th>Order</th><th>Customer</th><th>Card</th><th>Qty</th><th>Total</th><th>Status</th><th>Placed</th></tr></thead><tbody>{visibleOrders.map((order) => <tr key={order.id} data-testid={`row-order-${order.id}`}><td className="loofy-mono">{order.orderCode}<small>#{order.id}</small></td><td className="loofy-mono">{order.userId}</td><td><strong>{order.cardName}</strong><small>{order.brand} · {order.sku}</small></td><td>{order.quantity}</td><td className="loofy-amount">{money(order.totalPriceUsd)}</td><td><StatusPill status={order.status} /></td><td className="loofy-subtle">{dateLabel(order.createdAt)}</td></tr>)}</tbody></table></div> : <EmptyState title="No matching orders" detail="Try another order code, customer ID, or card name." />}</section>}
        {section === 'users' && <div className="loofy-stack loofy-user-desk">
          <section className="loofy-panel loofy-user-directory">
            <PanelTitle eyebrow="Identity & access" title="User accounts" detail="Search the Clerk directory, then inspect account facts and audited balance activity." count={`${usersQuery.data?.total ?? 0} accounts`} />
            <form className="loofy-toolbar loofy-user-search" onSubmit={(event) => { event.preventDefault(); setUserPage(1); setUserSearch(userSearchDraft.trim()); }}>
              <label className="loofy-search"><Search size={15} /><input value={userSearchDraft} onChange={(event) => setUserSearchDraft(event.target.value)} placeholder="Search name, email, or account ID" aria-label="Search user accounts" data-testid="search-admin-users" /></label>
              <button type="submit" className="loofy-button loofy-button-primary" data-testid="submit-admin-user-search">Search directory</button>
            </form>
            {usersQuery.isLoading ? <SkeletonRows /> : usersQuery.isError ? <div className="loofy-detail-error" role="alert">Could not load user accounts. <button type="button" className="loofy-text-button" onClick={() => void usersQuery.refetch()}>Retry</button></div> : usersQuery.data?.users.length ? <>
              <div className="loofy-table-wrap"><table><thead><tr><th>Account</th><th>Email</th><th>Created</th><th>Access</th><th /></tr></thead><tbody>{usersQuery.data.users.map((user) => <tr key={user.id} data-testid={`row-admin-user-${user.id}`} className={selectedUserId === user.id ? 'loofy-user-selected' : ''}>
                <td><strong>{user.name || 'Unnamed account'}</strong><small className="loofy-mono">{user.id}</small></td><td>{user.email || <span className="loofy-subtle">No primary email</span>}</td><td className="loofy-subtle">{dateLabel(user.createdAt)}</td><td><StatusPill status={user.isAdmin ? 'admin' : 'customer'} /></td><td><button type="button" className={`loofy-button loofy-button-small ${selectedUserId === user.id ? 'loofy-user-open' : ''}`} onClick={() => setSelectedUserId(user.id)} data-testid={`open-admin-user-${user.id}`}>{selectedUserId === user.id ? 'Selected' : 'View account'} <ChevronRight size={13} /></button></td>
              </tr>)}</tbody></table></div>
              <div className="loofy-user-pagination"><span>Page <strong>{usersQuery.data.page}</strong> of {Math.max(1, usersQuery.data.totalPages)} <i /> {usersQuery.data.total} accounts</span><div><button type="button" className="loofy-button loofy-button-small" onClick={() => setUserPage((page) => Math.max(1, page - 1))} disabled={userPage <= 1 || usersQuery.isFetching} data-testid="admin-users-previous">Previous</button><button type="button" className="loofy-button loofy-button-small" onClick={() => setUserPage((page) => page + 1)} disabled={userPage >= usersQuery.data.totalPages || usersQuery.isFetching} data-testid="admin-users-next">Next</button></div></div>
            </> : <EmptyState title="No user accounts found" detail={userSearch ? "Try a different name, email, or account ID." : "Accounts will appear here after users register."} />}
          </section>
          {selectedUserId && <section className="loofy-panel loofy-user-detail-panel" data-testid="admin-user-detail-panel">
            {selectedUserQuery.isLoading ? <SkeletonRows /> : selectedUserQuery.isError || !selectedUserQuery.data ? <div className="loofy-detail-error" role="alert">Could not load this account. <button type="button" className="loofy-text-button" onClick={() => void selectedUserQuery.refetch()}>Retry</button></div> : <>
              <div className="loofy-user-identity">
                <div className="loofy-user-monogram" aria-hidden="true">{(selectedUserQuery.data.user.name || selectedUserQuery.data.user.email || 'U').trim().slice(0, 1).toUpperCase()}</div>
                <div className="loofy-panel-heading"><div><span className="loofy-overline">Selected account</span><h2>{selectedUserQuery.data.user.name || 'Unnamed account'}</h2><p>{selectedUserQuery.data.user.email || 'No primary email'} <span className="loofy-user-separator">·</span> <span className="loofy-mono" data-testid="text-admin-user-id">{selectedUserQuery.data.user.id}</span></p></div><StatusPill status={selectedUserQuery.data.user.isAdmin ? 'admin' : 'customer'} /></div>
                <div className="loofy-user-balance" data-testid="text-admin-user-balance"><span>Available balance</span><strong>{money(selectedUserQuery.data.user.balanceUsd)}</strong></div>
              </div>
              <div className="loofy-user-metrics"><div><span>Account created</span><strong>{dateLabel(selectedUserQuery.data.user.createdAt)}</strong></div><div><span>Last sign in</span><strong>{selectedUserQuery.data.user.lastSignInAt ? dateLabel(selectedUserQuery.data.user.lastSignInAt) : 'Never'}</strong></div><div><span>Account ID</span><strong className="loofy-user-id-value">{selectedUserQuery.data.user.id}</strong></div></div>
              <div className="loofy-user-actions">
                <form className="loofy-user-adjustment" onSubmit={submitUserAdjustment}>
                  <div className="loofy-user-action-heading"><span className="loofy-user-action-mark"><CircleDollarSign size={15} /></span><div><h3>Adjust balance</h3><p>Every change is recorded in the audit history.</p></div></div>
                  <div className="loofy-user-adjustment-fields">
                    <label>Adjustment type<select value={adjustmentDirection} onChange={(event) => setAdjustmentDirection(event.target.value as 'credit' | 'debit')} data-testid="select-user-adjustment-direction"><option value="credit">Credit balance</option><option value="debit">Debit balance</option></select></label>
                    <label>Amount (USD)<input type="number" min="0.01" max="100000" step="0.01" required value={adjustmentAmount} onChange={(event) => setAdjustmentAmount(event.target.value)} placeholder="0.00" data-testid="input-user-adjustment-amount" /></label>
                  </div>
                  <label>Reason<textarea required maxLength={500} rows={3} value={adjustmentReason} onChange={(event) => setAdjustmentReason(event.target.value)} placeholder="Explain why this adjustment is needed" data-testid="input-user-adjustment-reason" /></label>
                  <div className="loofy-user-submit-row"><span>Required for audit · up to 500 characters</span><button type="submit" className="loofy-button loofy-button-primary" disabled={adjustmentAction.isPending || !adjustmentReason.trim() || !adjustmentAmount || Number(adjustmentAmount) <= 0} data-testid="submit-user-adjustment">{adjustmentAction.isPending ? <LoaderCircle size={14} className="loofy-spin" /> : <CircleDollarSign size={14} />} Record {adjustmentDirection}</button></div>
                </form>
                <div className={`loofy-user-grant ${selectedUserQuery.data.user.isAdmin ? 'is-admin' : ''}`}><div className="loofy-user-action-heading"><span className="loofy-user-action-mark"><ShieldCheck size={15} /></span><div><h3>Administrator access</h3><p>{selectedUserQuery.data.user.isAdmin ? 'This account currently has elevated access.' : 'Grant trusted staff access to the operations desk.'}</p></div></div>{selectedUserQuery.data.user.isAdmin ? <StatusPill status="admin" /> : <button type="button" className="loofy-button loofy-button-danger" disabled={grantAdminAction.isPending} onClick={() => { if (window.confirm(`Grant admin access to ${selectedUserQuery.data.user.email || selectedUserQuery.data.user.id}? This account will gain access to the operations desk.`)) void grantAdmin(); }} data-testid="grant-admin-user">{grantAdminAction.isPending ? <LoaderCircle size={14} className="loofy-spin" /> : <ShieldCheck size={14} />} Grant admin role</button>}</div>
              </div>
              <div className="loofy-user-history-grid">
                <div><h3>Order history <span>{selectedUserQuery.data.orders.length}</span></h3>{selectedUserQuery.data.orders.length ? <div className="loofy-table-wrap"><table><thead><tr><th>Order</th><th>Card</th><th>Qty</th><th>Total</th><th>Status</th><th>Placed</th></tr></thead><tbody>{selectedUserQuery.data.orders.map((order) => <tr key={order.id} data-testid={`row-user-order-${order.id}`}><td className="loofy-mono">{order.orderCode}<small>#{order.id}</small></td><td><strong>{order.cardName}</strong><small>{order.brand} · {order.sku}</small></td><td>{order.quantity}</td><td className="loofy-amount">{money(order.totalPriceUsd)}</td><td><StatusPill status={order.status} /></td><td className="loofy-subtle">{dateLabel(order.createdAt)}</td></tr>)}</tbody></table></div> : <EmptyState title="No card orders" detail="This account has not placed any card orders." />}</div>
                <div><h3>Balance adjustment history <span>{selectedUserQuery.data.adjustments.length}</span></h3>{selectedUserQuery.data.adjustments.length ? <div className="loofy-adjustment-history">{selectedUserQuery.data.adjustments.map((adjustment) => <article key={adjustment.id} data-testid={`row-user-adjustment-${adjustment.id}`}><div><StatusPill status={adjustment.direction} /><strong className={adjustment.direction === 'credit' ? 'credit' : 'debit'}>{adjustment.direction === 'credit' ? '+' : '−'}{money(adjustment.amountUsd)}</strong><time>{dateLabel(adjustment.createdAt)}</time></div><p>{adjustment.reason}</p><small>Adjustment #{adjustment.id} · By {adjustment.adminUserId} · {money(adjustment.balanceBeforeUsd)} → {money(adjustment.balanceAfterUsd)}</small></article>)}</div> : <EmptyState title="No adjustments recorded" detail="Balance changes will be listed here for audit." />}</div>
              </div>
            </>}
          </section>}
        </div>}
        {section === 'codes' && <div className="loofy-stack"><section className="loofy-panel"><PanelTitle eyebrow="Stored value" title="Create redeem codes" detail="Codes are generated by the account service and shown in the ledger after creation." count={`${data.stats.unusedRedeemCodes} unused`} /><form className="loofy-code-form" onSubmit={submitCodes}><label>Value per code<input type="number" min="0.01" max="100000" step="0.01" value={codeAmount} onChange={(event) => setCodeAmount(event.target.value)} required placeholder="25.00" data-testid="input-code-amount" /></label><label>Quantity<input type="number" min="1" max="100" step="1" value={codeCount} onChange={(event) => setCodeCount(event.target.value)} required data-testid="input-code-count" /></label><label>Expires in days <span className="loofy-label-note">optional</span><input type="number" min="1" max="3650" step="1" value={codeExpiry} onChange={(event) => setCodeExpiry(event.target.value)} placeholder="No expiry" data-testid="input-code-expiry" /></label><button type="submit" className="loofy-button loofy-button-primary" disabled={action.isPending}><Plus size={14} /> Generate codes</button></form></section>
          <section className="loofy-panel"><PanelTitle eyebrow="Code ledger" title="Redeem code history" detail="Unused and redeemed codes remain visible for audit. Revoking deletes a code." count={`${data.redeemCodes.length} codes`} />{data.redeemCodes.length ? <div className="loofy-table-wrap"><table><thead><tr><th>Code</th><th>Value</th><th>Redeemed by</th><th>Expires</th><th>Created</th><th /></tr></thead><tbody>{data.redeemCodes.map((code) => <tr key={code.id} data-testid={`row-redeem-code-${code.id}`}><td className="loofy-code-value">{code.code}</td><td className="loofy-amount">{money(code.amountUsd)}</td><td className="loofy-mono">{code.redeemedBy || <span className="loofy-subtle">Unused</span>}</td><td className="loofy-subtle">{code.expiresAt ? dateLabel(code.expiresAt) : 'No expiry'}</td><td className="loofy-subtle">{dateLabel(code.createdAt)}</td><td><button type="button" className="loofy-icon-button danger" title="Revoke code" aria-label={`Revoke code ${code.code}`} disabled={action.isPending} onClick={() => { if (window.confirm(`Revoke redeem code ${code.code}? This permanently deletes it.`)) void runAction({ action: 'delete_redeem_code', id: code.id }); }} data-testid={`revoke-code-${code.id}`}><X size={14} /></button></td></tr>)}</tbody></table></div> : <EmptyState title="No redeem codes" detail="Generate the first batch using the form above." />}</section></div>}
      </main>
    </div>
    {selectedTicket && <div className="loofy-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedTicket(null); }}><section className="loofy-ticket-modal" role="dialog" aria-modal="true" aria-labelledby="ticket-detail-title"><header className="loofy-modal-header"><div><span className="loofy-overline">Ticket #{selectedTicket.id} · {selectedTicket.issueType}</span><h2 id="ticket-detail-title">{selectedTicket.subject}</h2></div><button type="button" className="loofy-icon-button" aria-label="Close ticket detail" onClick={() => setSelectedTicket(null)}><X size={17} /></button></header>{ticketQuery.isLoading ? <SkeletonRows /> : ticketQuery.isError || !ticketQuery.data ? <div className="loofy-detail-error"><AlertCircle size={17} /><span>Could not load ticket details: {errorMessage(ticketQuery.error)}</span><button type="button" className="loofy-text-button" onClick={() => void ticketQuery.refetch()}>Retry</button></div> : <><div className="loofy-ticket-meta"><span>Customer <b>{ticketQuery.data.ticket.userId}</b></span><span>Related <b>{ticketQuery.data.ticket.relatedType}{ticketQuery.data.ticket.relatedRef ? ` · ${ticketQuery.data.ticket.relatedRef}` : ''}</b></span><StatusPill status={ticketQuery.data.ticket.status} /></div><div className="loofy-conversation">{ticketQuery.data.messages.map((message) => <article className={`loofy-message ${message.senderRole.toLowerCase() === 'admin' ? 'staff' : ''}`} key={message.id}><div className="loofy-message-head"><strong>{message.senderRole}</strong><time>{dateLabel(message.createdAt)}</time></div><p>{message.body}</p></article>)}</div>{ticketQuery.data.attachments.length > 0 && <div className="loofy-attachments"><strong>Ticket attachments <span>{ticketQuery.data.attachments.length}</span></strong><div>{ticketQuery.data.attachments.map((attachment, index) => <a key={`${attachment.name}-${index}`} href={attachment.dataUrl} target="_blank" rel="noreferrer" download={attachment.name} data-testid={`ticket-attachment-${index}`}><FileText size={14} />{attachment.name}<ArrowDownToLine size={13} /></a>)}</div></div>}<form className="loofy-reply-form" onSubmit={(event) => { event.preventDefault(); if (reply.trim()) void runAction({ action: 'reply_ticket', id: selectedTicket.id, message: reply.trim() }).then((result) => { if (result) setReply(''); }); }}><label htmlFor="ticket-reply">Reply to customer</label><textarea id="ticket-reply" value={reply} onChange={(event) => setReply(event.target.value)} maxLength={4000} rows={4} placeholder="Write a clear, helpful response…" data-testid="textarea-ticket-reply" /><div className="loofy-reply-footer"><span>{reply.length}/4000</span><div><button type="button" className="loofy-button loofy-button-quiet" disabled={action.isPending} onClick={() => void runAction({ action: 'set_ticket_status', id: selectedTicket.id, status: ticketQuery.data.ticket.status.toLowerCase() === 'closed' ? 'open' : 'closed' })}>{ticketQuery.data.ticket.status.toLowerCase() === 'closed' ? 'Reopen ticket' : 'Close ticket'}</button><button type="submit" className="loofy-button loofy-button-primary" disabled={!reply.trim() || action.isPending}>{action.isPending ? <LoaderCircle size={14} className="loofy-spin" /> : <Plus size={14} />} Send reply</button></div></div></form></>}</section></div>}
  </div>;
}

function PanelTitle({ eyebrow, title, detail, count }: { eyebrow: string; title: string; detail: string; count?: string }) {
  return <div className="loofy-panel-heading"><div><span className="loofy-overline">{eyebrow}</span><h2>{title}</h2><p>{detail}</p></div>{count && <div className="loofy-heading-count">{count}</div>}</div>;
}

function StatusPill({ status }: { status: string }) {
  return <span className={`loofy-status status-${statusTone(status)}`} data-testid={`status-${statusTone(status)}`}><i />{readableStatus(status)}</span>;
}

function StatCard({ label, value, hint, accent, icon, onClick }: { label: string; value: string | number; hint: string; accent: string; icon: ReactNode; onClick: () => void }) {
  return <button type="button" className={`loofy-stat-card accent-${accent}`} onClick={onClick} data-testid={`stat-${label.toLowerCase().replace(/\s+/g, '-')}`}><span className="loofy-stat-icon">{icon}</span><span className="loofy-stat-label">{label}</span><strong>{value}</strong><small>{hint}</small><ChevronRight size={14} className="loofy-stat-arrow" /></button>;
}

export default AdminDashboard;
