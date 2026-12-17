import { useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '@clerk/react';
import { ChevronDown, Search } from 'lucide-react';

type DepositHistoryItem = {
  id: string;
  orderId: string;
  depositId: string;
  method: string;
  amountUsd: number;
  status: 'paid' | 'pending' | 'expired' | 'failed' | 'rejected';
  rawStatus: string;
  transactionId: string;
  createdAt: string;
};

type ColumnKey = 'orderId' | 'depositId' | 'method' | 'amount' | 'status' | 'transactionId' | 'createdAt';

const apiBase = `${import.meta.env.BASE_URL}api`;
const PAGE_SIZE = 10;

const COLUMN_DEFS: Array<{ key: ColumnKey; label: string }> = [
  { key: 'orderId', label: 'Order ID' },
  { key: 'depositId', label: 'Deposit ID' },
  { key: 'method', label: 'Method' },
  { key: 'amount', label: 'Amount' },
  { key: 'status', label: 'Status' },
  { key: 'transactionId', label: 'Transaction ID' },
  { key: 'createdAt', label: 'Created At' },
];

export function MyDepositsPage() {
  const { getToken } = useAuth();
  const [deposits, setDeposits] = useState<DepositHistoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'paid' | 'pending' | 'expired' | 'failed' | 'rejected'>('all');
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());

  const [columnsOpen, setColumnsOpen] = useState(false);
  const [visibleCols, setVisibleCols] = useState<Record<ColumnKey, boolean>>({
    orderId: true,
    depositId: true,
    method: false,
    amount: true,
    status: true,
    transactionId: true,
    createdAt: true,
  });

  const columnsMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setIsLoading(true);
      setError('');
      try {
        const token = await getToken();
        const headers: Record<string, string> = {};
        if (token) headers.Authorization = `Bearer ${token}`;
        const res = await fetch(`${apiBase}/deposits/history`, {
          headers,
          credentials: 'same-origin',
        });
        const data = (await res.json()) as { deposits?: DepositHistoryItem[]; error?: string };
        if (!active) return;
        if (!res.ok || !Array.isArray(data.deposits)) {
          setError(data.error || 'Could not load deposit history.');
          return;
        }
        setDeposits(data.deposits);
      } catch {
        if (active) setError('Could not load deposit history.');
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [getToken]);

  useEffect(() => {
    const closeOnOutside = (e: PointerEvent) => {
      if (!columnsMenuRef.current?.contains(e.target as Node)) setColumnsOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutside);
    return () => document.removeEventListener('pointerdown', closeOnOutside);
  }, []);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return deposits.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.orderId.toLowerCase().includes(q) ||
        item.depositId.toLowerCase().includes(q) ||
        item.method.toLowerCase().includes(q)
      );
    });
  }, [deposits, searchQuery, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = useMemo(
    () => filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filtered, safePage],
  );

  useEffect(() => {
    setPage(1);
  }, [searchQuery, statusFilter]);

  const allOnPageSelected =
    pageItems.length > 0 && pageItems.every((item) => selectedIds.has(item.id));

  const toggleSelectAllOnPage = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allOnPageSelected) {
        for (const item of pageItems) next.delete(item.id);
      } else {
        for (const item of pageItems) next.add(item.id);
      }
      return next;
    });
  };

  const toggleRow = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const activeColCount =
    1 + COLUMN_DEFS.filter((c) => visibleCols[c.key]).length;

  return (
    <div className="loofy-my-deposits" data-testid="account-my-deposits-page">
      <style>{`
        .loofy-my-deposits {
          --md-ink: #f0f1ee;
          --md-muted: #9a9f9c;
          --md-dim: #757c78;
          --md-line: #282c2e;
          --md-panel: #131517;
          --md-panel-hi: #191c1e;
          width: 100%;
          color: var(--md-ink);
        }
        .loofy-my-deposits * { box-sizing: border-box; }
        .md-heading { margin: 0 0 20px; }
        .md-title {
          margin: 0;
          color: var(--md-ink);
          font-family: 'Manrope', sans-serif;
          font-size: 28px;
          font-weight: 750;
          letter-spacing: -.045em;
          line-height: 1.2;
        }
        .md-subtitle { margin: 5px 0 0; color: var(--md-muted); font-size: 14px; line-height: 1.45; }
        .md-col-wrap { position: relative; display: inline-block; margin-bottom: 14px; }
        .md-col-btn {
          display: inline-flex;
          height: 34px;
          align-items: center;
          gap: 7px;
          border: 1px solid var(--md-line);
          border-radius: 7px;
          background: var(--md-panel-hi);
          padding: 0 12px;
          color: var(--md-ink);
          font: inherit;
          font-size: 12px;
          font-weight: 650;
          cursor: pointer;
        }
        .md-col-btn:hover { border-color: #464c50; background: #222629; }
        .md-col-menu {
          position: absolute;
          top: calc(100% + 6px);
          left: 0;
          z-index: 30;
          min-width: 185px;
          border: 1px solid #34393c;
          border-radius: 8px;
          background: #141618;
          padding: 6px;
          box-shadow: 0 14px 36px rgba(0, 0, 0, .5);
          display: grid;
          gap: 2px;
        }
        .md-col-item {
          display: flex;
          align-items: center;
          gap: 8px;
          border-radius: 6px;
          padding: 6px 8px;
          color: var(--md-ink);
          font-size: 12px;
          cursor: pointer;
        }
        .md-col-item:hover { background: #222629; }
        .md-filters {
          display: grid;
          grid-template-columns: minmax(0, 1fr) 160px;
          gap: 12px;
          margin-bottom: 14px;
        }
        .md-filter-label {
          display: block;
          margin-bottom: 6px;
          color: var(--md-muted);
          font-size: 12px;
          font-weight: 650;
        }
        .md-search-box {
          position: relative;
        }
        .md-search-box svg {
          position: absolute;
          top: 50%;
          left: 11px;
          color: var(--md-dim);
          transform: translateY(-50%);
          pointer-events: none;
        }
        .md-search-input,
        .md-select {
          width: 100%;
          height: 38px;
          border: 1px solid var(--md-line);
          border-radius: 8px;
          background: var(--md-panel);
          color: var(--md-ink);
          font: inherit;
          font-size: 13px;
          outline: none;
        }
        .md-search-input { padding: 0 12px 0 34px; }
        .md-select { padding: 0 11px; }
        .md-search-input:focus, .md-select:focus { border-color: #52595d; }
        .md-table-card {
          border: 1px solid var(--md-line);
          border-radius: 12px;
          background: var(--md-panel);
          overflow: hidden;
        }
        .md-table-wrap { width: 100%; overflow-x: auto; }
        .md-table { width: 100%; border-collapse: collapse; font-size: 13px; }
        .md-table th {
          padding: 12px 14px;
          border-bottom: 1px solid var(--md-line);
          color: var(--md-muted);
          font-size: 12px;
          font-weight: 650;
          text-align: left;
          white-space: nowrap;
        }
        .md-table td {
          padding: 13px 14px;
          border-bottom: 1px solid rgba(255, 255, 255, .055);
          color: var(--md-ink);
          white-space: nowrap;
          font-variant-numeric: tabular-nums;
        }
        .md-table tbody tr:last-child td { border-bottom: 0; }
        .md-mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; }
        .md-amount { font-weight: 700; }
        .md-status {
          display: inline-flex;
          align-items: center;
          border-radius: 6px;
          padding: 3px 9px;
          font-size: 11px;
          font-weight: 700;
          text-transform: capitalize;
        }
        .md-status.is-paid { background: rgba(34, 197, 94, .16); color: #4ade80; }
        .md-status.is-pending { background: rgba(245, 158, 11, .16); color: #fb923c; }
        .md-status.is-expired { background: rgba(148, 163, 184, .14); color: var(--md-muted); }
        .md-status.is-failed { background: rgba(239, 68, 68, .16); color: #f87171; }
        .md-status.is-rejected { background: rgba(239, 68, 68, .16); color: #f87171; }
        .md-empty {
          padding: 32px 14px;
          color: var(--md-muted);
          font-size: 13px;
          text-align: center;
        }
        .md-foot {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 13px 16px;
          border-top: 1px solid var(--md-line);
          color: var(--md-muted);
          font-size: 12px;
        }
        .md-pager { display: flex; align-items: center; gap: 8px; }
        .md-page-btn {
          height: 32px;
          border: 1px solid var(--md-line);
          border-radius: 7px;
          background: var(--md-panel-hi);
          padding: 0 12px;
          color: var(--md-ink);
          font: inherit;
          font-size: 12px;
          font-weight: 650;
          cursor: pointer;
        }
        .md-page-btn:hover:not(:disabled) { border-color: #464c50; background: #222629; }
        .md-page-btn:disabled { opacity: .45; cursor: not-allowed; }
        .md-checkbox { width: 15px; height: 15px; accent-color: #83e2c2; cursor: pointer; }

        .account-light .loofy-my-deposits {
          --md-ink: #1e2421;
          --md-muted: #4c5751;
          --md-dim: #66706a;
          --md-line: #d6dcd8;
          --md-panel: #fbfcfa;
          --md-panel-hi: #f1f4f2;
        }
        .account-light .md-col-menu {
          border-color: #cfd6d2;
          background: #fbfcfa;
          box-shadow: 0 14px 36px rgba(30, 38, 33, .14);
        }
        .account-light .md-col-item:hover { background: #e9eeeb; }
        .account-light .md-table td { border-bottom-color: rgba(29, 60, 44, .08); }
        .account-light .md-status.is-paid { background: #dcfce7; color: #166534; }
        .account-light .md-status.is-pending { background: #ffedd5; color: #c2410c; }

        @media (max-width: 640px) {
          .md-title { font-size: 25px; }
          .md-filters { grid-template-columns: 1fr; }
        }
      `}</style>

      <header className="md-heading">
        <h1 className="md-title" data-testid="text-my-deposits-title">My Deposits</h1>
        <p className="md-subtitle">View and manage your deposit history</p>
      </header>

      <div className="md-col-wrap" ref={columnsMenuRef}>
        <button
          type="button"
          className="md-col-btn"
          onClick={() => setColumnsOpen((o) => !o)}
          aria-expanded={columnsOpen}
          data-testid="button-toggle-columns"
        >
          Columns
          <ChevronDown size={14} aria-hidden="true" />
        </button>
        {columnsOpen && (
          <div className="md-col-menu" role="menu">
            {COLUMN_DEFS.map((col) => (
              <label className="md-col-item" key={col.key}>
                <input
                  type="checkbox"
                  className="md-checkbox"
                  checked={visibleCols[col.key]}
                  onChange={() =>
                    setVisibleCols((prev) => ({ ...prev, [col.key]: !prev[col.key] }))
                  }
                />
                <span>{col.label}</span>
              </label>
            ))}
          </div>
        )}
      </div>

      <div className="md-filters">
        <div>
          <label className="md-filter-label" htmlFor="md-search">Search</label>
          <div className="md-search-box">
            <Search size={14} aria-hidden="true" />
            <input
              id="md-search"
              type="text"
              className="md-search-input"
              placeholder="Search by order ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              data-testid="input-search-deposits"
            />
          </div>
        </div>
        <div>
          <label className="md-filter-label" htmlFor="md-status-filter">Status Filter</label>
          <select
            id="md-status-filter"
            className="md-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            data-testid="select-deposit-status"
          >
            <option value="all">All Statuses</option>
            <option value="paid">Paid</option>
            <option value="pending">Pending</option>
            <option value="expired">Expired</option>
            <option value="failed">Failed</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
      </div>

      <section className="md-table-card" data-testid="panel-my-deposits-table">
        <div className="md-table-wrap">
          <table className="md-table">
            <thead>
              <tr>
                <th style={{ width: 42 }}>
                  <input
                    type="checkbox"
                    className="md-checkbox"
                    checked={allOnPageSelected}
                    onChange={toggleSelectAllOnPage}
                    aria-label="Select all deposits on this page"
                  />
                </th>
                {visibleCols.orderId && <th>Order ID</th>}
                {visibleCols.depositId && <th>Deposit ID</th>}
                {visibleCols.method && <th>Method</th>}
                {visibleCols.amount && <th>Amount</th>}
                {visibleCols.status && <th>Status</th>}
                {visibleCols.transactionId && <th>Transaction ID</th>}
                {visibleCols.createdAt && <th>Created At</th>}
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={activeColCount} className="md-empty">Loading deposits...</td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={activeColCount} className="md-empty">{error}</td>
                </tr>
              ) : pageItems.length === 0 ? (
                <tr>
                  <td colSpan={activeColCount} className="md-empty" data-testid="my-deposits-empty">
                    No deposits found.
                  </td>
                </tr>
              ) : (
                pageItems.map((item) => (
                  <tr key={item.id} data-testid={`deposit-history-row-${item.id}`}>
                    <td>
                      <input
                        type="checkbox"
                        className="md-checkbox"
                        checked={selectedIds.has(item.id)}
                        onChange={() => toggleRow(item.id)}
                        aria-label={`Select deposit ${item.orderId}`}
                      />
                    </td>
                    {visibleCols.orderId && <td className="md-mono">{item.orderId}</td>}
                    {visibleCols.depositId && <td className="md-mono">{item.depositId || '-'}</td>}
                    {visibleCols.method && <td>{item.method}</td>}
                    {visibleCols.amount && <td className="md-amount">${item.amountUsd.toFixed(2)}</td>}
                    {visibleCols.status && (
                      <td>
                        <span className={`md-status is-${item.status}`}>{item.status}</span>
                      </td>
                    )}
                    {visibleCols.transactionId && <td className="md-mono">{item.transactionId || '-'}</td>}
                    {visibleCols.createdAt && <td>{new Date(item.createdAt).toLocaleString()}</td>}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="md-foot">
          <span data-testid="text-deposits-pagination">
            Page {safePage} of {totalPages} ({filtered.length} total {filtered.length === 1 ? 'deposit' : 'deposits'})
          </span>
          <div className="md-pager">
            <button
              type="button"
              className="md-page-btn"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              data-testid="button-deposits-prev"
            >
              Previous
            </button>
            <button
              type="button"
              className="md-page-btn"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              data-testid="button-deposits-next"
            >
              Next
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
