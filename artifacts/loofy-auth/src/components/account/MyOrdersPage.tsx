import { useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '@clerk/react';
import { Link } from 'wouter';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Package,
  Search,
  Ticket,
  X,
} from 'lucide-react';

type CardOrder = {
  id: number;
  orderCode: string;
  cardId: number;
  sku: string;
  cardName: string;
  brand: string;
  base: string;
  bin: string;
  denominationUsd: number;
  unitPriceUsd: number;
  quantity: number;
  totalPriceUsd: number;
  status: string;
  createdAt: string;
};

type ColumnKey = 'orderCode' | 'base' | 'quantity' | 'bin' | 'unitPrice' | 'total' | 'status' | 'createdAt';

const apiBase = `${import.meta.env.BASE_URL}api`;
const PAGE_SIZE_OPTIONS = [10, 25, 50];
const COLUMN_DEFS: Array<{ key: ColumnKey; label: string }> = [
  { key: 'orderCode', label: 'Order ID' },
  { key: 'base', label: 'Base Name' },
  { key: 'quantity', label: 'Quantity' },
  { key: 'bin', label: 'BINs' },
  { key: 'unitPrice', label: 'Price/Card' },
  { key: 'total', label: 'Total Amount' },
  { key: 'status', label: 'Status' },
  { key: 'createdAt', label: 'Date' },
];

const money = (amount: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(amount) || 0);

const formatDate = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : new Intl.DateTimeFormat('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      }).format(date);
};

const csvCell = (value: string | number) => {
  let text = String(value ?? '');
  if (/^[\t\r =+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
};

const downloadOrdersCsv = (orders: CardOrder[], filename: string) => {
  const headers = ['Order ID', 'Base Name', 'Quantity', 'BINs', 'Price/Card', 'Total Amount', 'Status', 'Date'];
  const rows = orders.map((order) => [
    order.orderCode,
    order.base || order.cardName,
    order.quantity,
    order.bin,
    money(order.unitPriceUsd),
    money(order.totalPriceUsd),
    order.status,
    formatDate(order.createdAt),
  ]);
  const csv = [headers, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

const supportHref = (order: CardOrder) =>
  `/account/tickets/create?${new URLSearchParams({
    relatedRef: order.orderCode,
    subject: `Help with card order ${order.orderCode}`,
  }).toString()}`;

export function MyOrdersPage() {
  const { getToken } = useAuth();
  const [orders, setOrders] = useState<CardOrder[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(() => new Set());
  const [visibleCols, setVisibleCols] = useState<Record<ColumnKey, boolean>>({
    orderCode: true,
    base: true,
    quantity: true,
    bin: true,
    unitPrice: true,
    total: true,
    status: true,
    createdAt: true,
  });
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [detailOrder, setDetailOrder] = useState<CardOrder | null>(null);
  const columnsMenuRef = useRef<HTMLDivElement>(null);
  const columnsButtonRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const lastDialogTriggerRef = useRef<HTMLElement | null>(null);

  const loadOrders = async () => {
    setIsLoading(true);
    setError('');
    try {
      const token = await getToken();
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      const response = await fetch(`${apiBase}/gift-cards/orders`, {
        headers,
        credentials: 'same-origin',
      });
      const data = (await response.json()) as { orders?: CardOrder[]; error?: string };
      if (!response.ok || !Array.isArray(data.orders)) {
        setError(data.error || 'We couldn’t load your card orders.');
        return;
      }
      setOrders(data.orders);
    } catch {
      setError('We couldn’t load your card orders. Check your connection and try again.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    const load = async () => {
      setIsLoading(true);
      setError('');
      try {
        const token = await getToken();
        const headers: Record<string, string> = {};
        if (token) headers.Authorization = `Bearer ${token}`;
        const response = await fetch(`${apiBase}/gift-cards/orders`, {
          headers,
          credentials: 'same-origin',
        });
        const data = (await response.json()) as { orders?: CardOrder[]; error?: string };
        if (!active) return;
        if (!response.ok || !Array.isArray(data.orders)) {
          setError(data.error || 'We couldn’t load your card orders.');
          return;
        }
        setOrders(data.orders);
      } catch {
        if (active) setError('We couldn’t load your card orders. Check your connection and try again.');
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
    if (!columnsOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!columnsMenuRef.current?.contains(event.target as Node)) setColumnsOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setColumnsOpen(false);
        columnsButtonRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [columnsOpen]);

  useEffect(() => {
    if (!detailOrder) return;
    const previous = document.activeElement as HTMLElement | null;
    const focusTimer = window.setTimeout(() => dialogRef.current?.focus(), 0);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDetailOrder(null);
      if (event.key === 'Tab' && dialogRef.current) {
        const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], [tabindex="0"]',
        );
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', onKeyDown);
      (lastDialogTriggerRef.current ?? previous)?.focus();
    };
  }, [detailOrder]);

  const filteredOrders = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return orders;
    return orders.filter((order) =>
      [order.orderCode, order.base, order.bin, order.cardName, order.brand, order.sku, order.status]
        .some((value) => String(value ?? '').toLowerCase().includes(query)),
    );
  }, [orders, search]);
  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageOrders = useMemo(
    () => filteredOrders.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filteredOrders, pageSize, safePage],
  );
  const allPageSelected = pageOrders.length > 0 && pageOrders.every((order) => selectedIds.has(order.id));
  const activeColumnCount = 2 + COLUMN_DEFS.filter((column) => visibleCols[column.key]).length;

  useEffect(() => {
    setPage(1);
  }, [search, pageSize]);

  const toggleSelectPage = () => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (allPageSelected) pageOrders.forEach((order) => next.delete(order.id));
      else pageOrders.forEach((order) => next.add(order.id));
      return next;
    });
  };

  const openDetails = (order: CardOrder, trigger: HTMLElement) => {
    lastDialogTriggerRef.current = trigger;
    setDetailOrder(order);
  };

  return (
    <div className="loofy-orders" data-testid="account-my-orders-page">
      <style>{`
        .loofy-orders {
          --mo-ink: #eef0ed;
          --mo-muted: #9ca0a2;
          --mo-dim: #73787a;
          --mo-line: #2d3031;
          --mo-panel: #141817;
          --mo-raised: #1c1e1f;
          --mo-accent: #f1f1ef;
          width: 100%;
          color: var(--mo-ink);
        }
        .loofy-orders * { box-sizing: border-box; }
        .mo-heading { margin: 0 0 24px; }
        .mo-title { margin: 0; font-family: 'Manrope', sans-serif; font-size: 28px; font-weight: 750; letter-spacing: -.045em; line-height: 1.2; }
        .mo-subtitle { margin: 7px 0 0; color: var(--mo-muted); font-size: 14px; line-height: 1.5; }
        .mo-toolbar { display: flex; align-items: end; justify-content: space-between; gap: 12px; margin-bottom: 14px; }
        .mo-search-label { display: block; margin-bottom: 6px; color: var(--mo-muted); font-size: 11px; font-weight: 650; }
        .mo-search { position: relative; width: min(100%, 360px); }
        .mo-search-input-wrap { position: relative; }
        .mo-search-input-wrap svg { position: absolute; top: 50%; left: 12px; color: var(--mo-dim); transform: translateY(-50%); pointer-events: none; }
        .mo-search input {
          width: 100%; height: 39px; padding: 0 12px 0 36px; border: 1px solid var(--mo-line); border-radius: 8px;
          outline: none; background: var(--mo-panel); color: var(--mo-ink); font: inherit; font-size: 13px;
        }
        .mo-search input:focus, .mo-select:focus, .mo-button:focus-visible, .mo-icon-btn:focus-visible, .mo-page-btn:focus-visible, .mo-close:focus-visible {
          outline: 2px solid var(--mo-accent); outline-offset: 2px;
        }
        .mo-tools { display: flex; align-items: center; gap: 8px; }
        .mo-button, .mo-page-btn {
          min-height: 36px; display: inline-flex; align-items: center; justify-content: center; gap: 8px;
          border: 1px solid var(--mo-line); border-radius: 8px; background: var(--mo-raised); padding: 0 12px;
          color: var(--mo-ink); font: inherit; font-size: 12px; font-weight: 650; white-space: nowrap; cursor: pointer;
          transition: background .16s ease, border-color .16s ease, transform .16s ease;
        }
        .mo-button:hover, .mo-page-btn:hover:not(:disabled), .mo-icon-btn:hover { border-color: #505355; background: #252728; }
        .mo-button:active, .mo-page-btn:active:not(:disabled) { transform: translateY(1px); }
        .mo-columns-wrap { position: relative; }
        .mo-columns-menu {
          position: absolute; z-index: 20; top: calc(100% + 7px); right: 0; width: 190px; display: grid; gap: 2px;
          padding: 7px; border: 1px solid #373a3b; border-radius: 9px; background: #181a1b;
          box-shadow: 0 18px 44px rgba(0,0,0,.42);
        }
        .mo-columns-heading { padding: 5px 8px 7px; color: var(--mo-dim); font-size: 10px; font-weight: 750; letter-spacing: .1em; text-transform: uppercase; }
        .mo-column-option { display: flex; align-items: center; gap: 9px; min-height: 31px; border-radius: 6px; padding: 5px 8px; color: var(--mo-ink); font-size: 12px; cursor: pointer; }
        .mo-column-option:hover { background: #282a2b; }
        .mo-checkbox { width: 15px; height: 15px; margin: 0; accent-color: #f1f1ef; cursor: pointer; }
        .mo-table-card { overflow: hidden; border: 1px solid var(--mo-line); border-radius: 11px; background: var(--mo-panel); }
        .mo-table-scroll { width: 100%; overflow-x: auto; }
        .mo-table { width: 100%; border-collapse: collapse; font-size: 12px; }
        .mo-table th { padding: 12px 13px; border-bottom: 1px solid var(--mo-line); color: var(--mo-muted); font-size: 10px; font-weight: 700; letter-spacing: .025em; text-align: left; white-space: nowrap; }
        .mo-table td { padding: 12px 13px; border-bottom: 1px solid rgba(255,255,255,.055); color: var(--mo-ink); white-space: nowrap; vertical-align: middle; }
        .mo-table tbody tr:last-child td { border-bottom: 0; }
        .mo-table tbody tr:hover { background: rgba(255,255,255,.018); }
        .mo-check-cell { width: 40px; text-align: center !important; }
        .mo-order-code { color: #d0d2d2 !important; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; }
        .mo-product { display: flex; align-items: center; gap: 10px; min-width: 172px; }
        .mo-product-mark { display: grid; width: 30px; height: 30px; flex: 0 0 auto; place-items: center; border: 1px solid #3b3e3f; border-radius: 8px; background: #222425; color: var(--mo-accent); }
        .mo-product-name { max-width: 210px; overflow: hidden; color: var(--mo-ink); font-weight: 650; text-overflow: ellipsis; }
        .mo-product-brand { margin-top: 2px; color: var(--mo-muted); font-size: 10px; }
        .mo-mono { color: #bdc0c1 !important; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; }
        .mo-price { font-variant-numeric: tabular-nums; font-weight: 700; }
        .mo-status { display: inline-flex; align-items: center; min-height: 22px; border: 1px solid rgba(255,255,255,.16); border-radius: 999px; background: rgba(255,255,255,.09); padding: 2px 9px; color: #d5d7d7; font-size: 10px; font-weight: 700; text-transform: capitalize; }
        .mo-row-actions { display: flex; gap: 5px; }
        .mo-icon-btn { display: grid; width: 30px; height: 30px; place-items: center; border: 1px solid transparent; border-radius: 7px; background: transparent; color: var(--mo-muted); cursor: pointer; }
        .mo-icon-btn[aria-label]:hover { color: var(--mo-ink); }
        .mo-state { padding: 42px 18px; color: var(--mo-muted); text-align: center; }
        .mo-state-icon { display: grid; width: 42px; height: 42px; margin: 0 auto 13px; place-items: center; border: 1px solid var(--mo-line); border-radius: 12px; background: var(--mo-raised); color: var(--mo-accent); }
        .mo-state-title { margin: 0 0 5px; color: var(--mo-ink); font-size: 13px; font-weight: 700; }
        .mo-state-copy { margin: 0; font-size: 12px; line-height: 1.55; }
        .mo-retry { margin-top: 14px; }
        .mo-skeleton-row td { padding-top: 15px; padding-bottom: 15px; }
        .mo-skeleton { display: block; height: 11px; max-width: 118px; border-radius: 5px; background: linear-gradient(90deg, #222425 20%, #2d2f30 50%, #222425 80%); background-size: 220% 100%; animation: mo-shimmer 1.5s ease-in-out infinite; }
        @keyframes mo-shimmer { to { background-position: -220% 0; } }
        .mo-footer { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 14px; border-top: 1px solid var(--mo-line); color: var(--mo-muted); font-size: 11px; }
        .mo-foot-left, .mo-pager { display: flex; align-items: center; gap: 9px; }
        .mo-select { height: 30px; border: 1px solid var(--mo-line); border-radius: 6px; background: var(--mo-raised); padding: 0 8px; color: var(--mo-ink); font: inherit; font-size: 11px; }
        .mo-page-btn { min-height: 30px; padding: 0 10px; font-size: 11px; }
        .mo-page-btn:disabled { opacity: .4; cursor: not-allowed; }
        .mo-selection-note { color: var(--mo-accent); }
        .mo-overlay { position: fixed; z-index: 1000; inset: 0; display: grid; place-items: center; overflow-y: auto; background: rgba(5,8,7,.76); padding: 22px; backdrop-filter: blur(5px); }
        .mo-dialog { position: relative; width: min(100%, 520px); max-height: min(86vh, 720px); overflow-y: auto; border: 1px solid #373a3b; border-radius: 14px; background: #17191a; padding: 23px; box-shadow: 0 24px 80px rgba(0,0,0,.5); outline: none; }
        .mo-dialog-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 15px; margin-bottom: 19px; }
        .mo-dialog-title { margin: 0; font-size: 19px; font-weight: 750; letter-spacing: -.025em; }
        .mo-dialog-subtitle { margin: 5px 0 0; color: var(--mo-muted); font-size: 12px; }
        .mo-close { display: grid; width: 31px; height: 31px; flex: 0 0 auto; place-items: center; border: 1px solid var(--mo-line); border-radius: 7px; background: var(--mo-raised); color: var(--mo-muted); cursor: pointer; }
        .mo-detail-panel { border: 1px solid var(--mo-line); border-radius: 10px; background: #1b1d1e; padding: 15px; }
        .mo-detail-product { display: flex; align-items: center; gap: 12px; margin-bottom: 17px; padding-bottom: 15px; border-bottom: 1px solid var(--mo-line); }
        .mo-detail-product .mo-product-mark { width: 39px; height: 39px; }
        .mo-detail-product-name { color: var(--mo-ink); font-size: 14px; font-weight: 700; }
        .mo-detail-grid { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: 15px 18px; }
        .mo-detail-label { display: block; margin-bottom: 5px; color: var(--mo-muted); font-size: 10px; font-weight: 600; }
        .mo-detail-value { display: block; overflow-wrap: anywhere; color: var(--mo-ink); font-size: 12px; font-weight: 650; }
        .mo-dialog-actions { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 9px; margin-top: 16px; }
        .mo-dialog-actions a { text-decoration: none; }
        .mo-support-link { color: var(--mo-accent); }
        .account-light .loofy-orders { --mo-ink:#202224; --mo-muted:#5c6062; --mo-dim:#777b7d; --mo-line:#d7d9da; --mo-panel:#fbfbfb; --mo-raised:#f1f1f1; --mo-accent:#202224; }
        .account-light .mo-columns-menu, .account-light .mo-dialog { border-color: #d7d9da; background: #fbfbfb; box-shadow: 0 18px 44px rgba(0,0,0,.12); }
        .account-light .mo-table td { border-bottom-color: rgba(0,0,0,.08); }
        .account-light .mo-product-mark { border-color:#d4d6d7; background:#eff0f0; }
        .account-light .mo-status { border-color:#d4d6d7; background:#eff0f0; color:#343739; }
        .account-light .mo-detail-panel { border-color:#d7d9da; background:#f4f4f4; }
        @media (max-width: 720px) {
          .mo-toolbar { align-items: stretch; flex-direction: column; }
          .mo-search { width: 100%; }
          .mo-tools { justify-content: space-between; }
          .mo-columns-menu { right: 0; }
          .mo-footer { align-items: flex-start; flex-direction: column; }
          .mo-foot-left { flex-wrap: wrap; }
          .mo-pager { align-self: flex-end; }
        }
        @media (max-width: 480px) {
          .mo-title { font-size: 25px; }
          .mo-overlay { align-items: end; padding: 0; }
          .mo-dialog { width: 100%; max-height: 90dvh; border-radius: 16px 16px 0 0; padding: 20px 17px; }
          .mo-detail-grid { gap: 13px 12px; }
          .mo-dialog-actions { flex-direction: column; }
          .mo-dialog-actions .mo-button { width: 100%; }
        }
        @media (prefers-reduced-motion: reduce) {
          .mo-skeleton { animation: none; }
          .mo-button, .mo-page-btn { transition: none; }
        }
      `}</style>

      <header className="mo-heading">
        <h1 className="mo-title" data-testid="text-my-orders-title">My Orders</h1>
        <p className="mo-subtitle">A record of your completed card purchases.</p>
      </header>

      <div className="mo-toolbar">
        <div className="mo-search">
          <label className="mo-search-label" htmlFor="mo-search">Search orders</label>
          <div className="mo-search-input-wrap">
            <Search size={15} aria-hidden="true" />
            <input
              id="mo-search"
              type="search"
              placeholder="Search orders..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              data-testid="input-search-orders"
            />
          </div>
        </div>
        <div className="mo-tools">
          <div className="mo-columns-wrap" ref={columnsMenuRef}>
            <button
              ref={columnsButtonRef}
              type="button"
              className="mo-button"
              aria-haspopup="true"
              aria-expanded={columnsOpen}
              onClick={() => setColumnsOpen((open) => !open)}
              data-testid="button-order-columns"
            >
              Columns <ChevronDown size={14} aria-hidden="true" />
            </button>
            {columnsOpen && (
              <div className="mo-columns-menu" role="group" aria-label="Visible order columns">
                <span className="mo-columns-heading">Show columns</span>
                {COLUMN_DEFS.map((column) => (
                  <label className="mo-column-option" key={column.key}>
                    <input
                      className="mo-checkbox"
                      type="checkbox"
                      checked={visibleCols[column.key]}
                      onChange={() => setVisibleCols((current) => ({ ...current, [column.key]: !current[column.key] }))}
                    />
                    {column.label}
                  </label>
                ))}
              </div>
            )}
          </div>
          <button
            type="button"
            className="mo-button"
            onClick={() => {
              const selectedOrders = orders.filter((order) => selectedIds.has(order.id));
              downloadOrdersCsv(
                selectedOrders.length ? selectedOrders : orders,
                selectedOrders.length ? 'loofy-selected-card-orders.csv' : 'loofy-card-orders.csv',
              );
            }}
            disabled={orders.length === 0 || isLoading}
            data-testid="button-export-all-orders"
          >
            <Download size={14} aria-hidden="true" />
            {selectedIds.size > 0 ? `Export selected (${selectedIds.size})` : 'Export all'}
          </button>
        </div>
      </div>

      <section className="mo-table-card" aria-label="Card order history" data-testid="panel-my-orders">
        <div className="mo-table-scroll">
          <table className="mo-table">
            <thead>
              <tr>
                <th className="mo-check-cell">
                  <input
                    type="checkbox"
                    className="mo-checkbox"
                    checked={allPageSelected}
                    onChange={toggleSelectPage}
                    aria-label="Select all orders on this page"
                    disabled={pageOrders.length === 0}
                  />
                </th>
                {visibleCols.orderCode && <th>Order ID</th>}
                {visibleCols.base && <th>Base Name</th>}
                {visibleCols.quantity && <th>Quantity</th>}
                {visibleCols.bin && <th>BINs</th>}
                {visibleCols.unitPrice && <th>Price/Card</th>}
                {visibleCols.total && <th>Total Amount</th>}
                {visibleCols.status && <th>Status</th>}
                {visibleCols.createdAt && <th>Date</th>}
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array.from({ length: 5 }, (_, index) => (
                  <tr className="mo-skeleton-row" key={`skeleton-${index}`} aria-hidden="true">
                    <td className="mo-check-cell"><span className="mo-skeleton" style={{ width: 14 }} /></td>
                    {Array.from({ length: activeColumnCount - 2 }, (_, col) => (
                      <td key={col}><span className="mo-skeleton" style={{ width: col % 2 ? 115 : 72 }} /></td>
                    ))}
                    <td><span className="mo-skeleton" style={{ width: 48 }} /></td>
                  </tr>
                ))
              ) : error ? (
                <tr>
                  <td colSpan={activeColumnCount} className="mo-state">
                    <div className="mo-state-icon"><Package size={18} aria-hidden="true" /></div>
                    <p className="mo-state-title">Orders aren’t available right now</p>
                    <p className="mo-state-copy">{error}</p>
                    <button type="button" className="mo-button mo-retry" onClick={() => void loadOrders()}>
                      Try again
                    </button>
                  </td>
                </tr>
              ) : pageOrders.length === 0 ? (
                <tr>
                  <td colSpan={activeColumnCount} className="mo-state" data-testid="my-orders-empty">
                    <div className="mo-state-icon"><Package size={18} aria-hidden="true" /></div>
                    <p className="mo-state-title">{search ? 'No matching orders' : 'No card orders yet'}</p>
                    <p className="mo-state-copy">
                      {search ? 'Try a different order code, product name or SKU.' : 'Completed card purchases will appear here.'}
                    </p>
                  </td>
                </tr>
              ) : (
                pageOrders.map((order) => (
                  <tr key={order.id} data-testid={`card-order-row-${order.id}`}>
                    <td className="mo-check-cell">
                      <input
                        type="checkbox"
                        className="mo-checkbox"
                        checked={selectedIds.has(order.id)}
                        onChange={() => setSelectedIds((current) => {
                          const next = new Set(current);
                          if (next.has(order.id)) next.delete(order.id);
                          else next.add(order.id);
                          return next;
                        })}
                        aria-label={`Select order ${order.orderCode}`}
                      />
                    </td>
                    {visibleCols.orderCode && <td className="mo-order-code">{order.orderCode}</td>}
                    {visibleCols.base && <td>{order.base || order.cardName}</td>}
                    {visibleCols.quantity && <td>{order.quantity}</td>}
                    {visibleCols.bin && <td className="mo-mono">{order.bin || '—'}</td>}
                    {visibleCols.unitPrice && <td>{money(order.unitPriceUsd)}</td>}
                    {visibleCols.total && <td className="mo-price">{money(order.totalPriceUsd)}</td>}
                    {visibleCols.status && <td><span className="mo-status">{order.status}</span></td>}
                    {visibleCols.createdAt && <td>{formatDate(order.createdAt)}</td>}
                    <td>
                      <div className="mo-row-actions">
                        <button
                          type="button"
                          className="mo-icon-btn"
                          aria-label={`View order ${order.orderCode}`}
                          title="View order"
                          onClick={(event) => openDetails(order, event.currentTarget)}
                        >
                          <ExternalLink size={15} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="mo-icon-btn"
                          aria-label={`Export order ${order.orderCode} as CSV`}
                          title="Export order CSV"
                          onClick={() => downloadOrdersCsv([order], `loofy-order-${order.orderCode}.csv`)}
                        >
                          <Download size={15} aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <footer className="mo-footer">
          <div className="mo-foot-left">
            <label htmlFor="mo-page-size">Rows</label>
            <select
              id="mo-page-size"
              className="mo-select"
              value={pageSize}
              onChange={(event) => setPageSize(Number(event.target.value))}
              aria-label="Orders per page"
            >
              {PAGE_SIZE_OPTIONS.map((size) => <option key={size} value={size}>{size}</option>)}
            </select>
            <span>
              {filteredOrders.length === 0 ? '0 orders' : `${(safePage - 1) * pageSize + 1}–${Math.min(safePage * pageSize, filteredOrders.length)} of ${filteredOrders.length}`}
            </span>
            {selectedIds.size > 0 && <span className="mo-selection-note">{selectedIds.size} selected</span>}
          </div>
          <div className="mo-pager" aria-label="Order list pagination">
            <span>Page {safePage} of {totalPages}</span>
            <button
              type="button"
              className="mo-page-btn"
              disabled={safePage <= 1 || isLoading || Boolean(error)}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              aria-label="Previous page"
            >
              <ChevronLeft size={14} aria-hidden="true" /> Previous
            </button>
            <button
              type="button"
              className="mo-page-btn"
              disabled={safePage >= totalPages || isLoading || Boolean(error)}
              onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
              aria-label="Next page"
            >
              Next <ChevronRight size={14} aria-hidden="true" />
            </button>
          </div>
        </footer>
      </section>

      {detailOrder && (
        <div
          className="mo-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setDetailOrder(null);
          }}
        >
          <div
            ref={dialogRef}
            className="mo-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="mo-dialog-title"
            aria-describedby="mo-dialog-subtitle"
            tabIndex={-1}
          >
            <div className="mo-dialog-head">
              <div>
                <h2 className="mo-dialog-title" id="mo-dialog-title">Order details</h2>
                <p className="mo-dialog-subtitle" id="mo-dialog-subtitle">Purchase summary for {detailOrder.orderCode}</p>
              </div>
              <button type="button" className="mo-close" aria-label="Close order details" onClick={() => setDetailOrder(null)}>
                <X size={16} aria-hidden="true" />
              </button>
            </div>
            <div className="mo-detail-panel">
              <div className="mo-detail-product">
                <span className="mo-product-mark"><Package size={18} aria-hidden="true" /></span>
                <span>
                  <span className="mo-detail-product-name">{detailOrder.cardName}</span>
                  <span className="mo-product-brand">{detailOrder.brand}</span>
                </span>
              </div>
              <div className="mo-detail-grid">
                <div><span className="mo-detail-label">Order code</span><span className="mo-detail-value">{detailOrder.orderCode}</span></div>
                <div><span className="mo-detail-label">SKU</span><span className="mo-detail-value">{detailOrder.sku}</span></div>
                <div><span className="mo-detail-label">Denomination</span><span className="mo-detail-value">{money(detailOrder.denominationUsd)}</span></div>
                <div><span className="mo-detail-label">Quantity</span><span className="mo-detail-value">{detailOrder.quantity}</span></div>
                <div><span className="mo-detail-label">Unit price</span><span className="mo-detail-value">{money(detailOrder.unitPriceUsd)}</span></div>
                <div><span className="mo-detail-label">Order total</span><span className="mo-detail-value">{money(detailOrder.totalPriceUsd)}</span></div>
                <div><span className="mo-detail-label">Status</span><span className="mo-detail-value"><span className="mo-status">{detailOrder.status}</span></span></div>
                <div><span className="mo-detail-label">Purchased</span><span className="mo-detail-value">{formatDate(detailOrder.createdAt)}</span></div>
              </div>
            </div>
            <div className="mo-dialog-actions">
              <Link
                className="mo-button mo-support-link"
                href={supportHref(detailOrder)}
                onClick={() => setDetailOrder(null)}
              >
                <Ticket size={14} aria-hidden="true" /> Create support ticket
              </Link>
              <button
                type="button"
                className="mo-button"
                onClick={() => downloadOrdersCsv([detailOrder], `loofy-order-${detailOrder.orderCode}.csv`)}
              >
                <Download size={14} aria-hidden="true" /> Export this order
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

