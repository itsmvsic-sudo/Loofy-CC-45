import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '@clerk/react';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Coins,
  Copy,
  Loader2,
  Minus,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react';

type CoinNetworkOption = {
  payCurrency: string;
  networkCode: string;
  networkName: string;
  logoUrl: string;
  extraIdExists: boolean;
};

type CoinGroup = {
  symbol: string;
  name: string;
  logoUrl: string;
  isPopular: boolean;
  priority: number;
  networks: CoinNetworkOption[];
};

type DepositInvoice = {
  id: number;
  paymentId: string;
  orderId: string;
  priceAmount: number;
  priceCurrency: string;
  payAmount: string;
  actuallyPaid: string | null;
  payCurrency: string;
  coinSymbol: string;
  coinName: string;
  networkName: string;
  payAddress: string;
  payinExtraId: string | null;
  status: string;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
};

const apiBase = `${import.meta.env.BASE_URL}api`;
const PRESET_AMOUNTS = [15, 20, 25, 50, 100];

const STATUS_META: Record<string, { label: string; tone: 'pending' | 'success' | 'danger' }> = {
  waiting: { label: 'Waiting for payment', tone: 'pending' },
  confirming: { label: 'Confirming', tone: 'pending' },
  confirmed: { label: 'Confirmed', tone: 'success' },
  sending: { label: 'Processing', tone: 'pending' },
  partially_paid: { label: 'Partially paid', tone: 'pending' },
  finished: { label: 'Completed', tone: 'success' },
  failed: { label: 'Failed', tone: 'danger' },
  refunded: { label: 'Refunded', tone: 'danger' },
  expired: { label: 'Expired', tone: 'danger' },
};

function CoinBadge({ logoUrl, symbol }: { logoUrl?: string; symbol: string }) {
  const [imgFailed, setImgFailed] = useState(false);

  if (logoUrl && !imgFailed) {
    return (
      <img
        src={logoUrl}
        alt=""
        className="deposit-coin-logo"
        onError={() => setImgFailed(true)}
      />
    );
  }

  return (
    <span className="deposit-coin-fallback" aria-hidden="true">
      {symbol.slice(0, 3)}
    </span>
  );
}

export function DepositPage() {
  const { getToken } = useAuth();
  const [coins, setCoins] = useState<CoinGroup[]>([]);
  const [isLoadingCoins, setIsLoadingCoins] = useState(true);
  const [coinsError, setCoinsError] = useState('');

  const [selectedCoinSymbol, setSelectedCoinSymbol] = useState('');
  const [selectedPayCurrency, setSelectedPayCurrency] = useState('');
  const [coinMenuOpen, setCoinMenuOpen] = useState(false);
  const [networkMenuOpen, setNetworkMenuOpen] = useState(false);
  const [coinQuery, setCoinQuery] = useState('');
  const [networkQuery, setNetworkQuery] = useState('');

  const [amountInput, setAmountInput] = useState('15.00');
  const [minDepositUsd, setMinDepositUsd] = useState(15);

  const [isCreating, setIsCreating] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [invoice, setInvoice] = useState<DepositInvoice | null>(null);
  const [isRefreshingStatus, setIsRefreshingStatus] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const coinDropdownRef = useRef<HTMLDivElement>(null);
  const networkDropdownRef = useRef<HTMLDivElement>(null);

  const selectedCoin = useMemo(
    () => coins.find((c) => c.symbol === selectedCoinSymbol) ?? null,
    [coins, selectedCoinSymbol],
  );

  const selectedNetwork = useMemo(
    () => selectedCoin?.networks.find((n) => n.payCurrency === selectedPayCurrency) ?? null,
    [selectedCoin, selectedPayCurrency],
  );

  const filteredCoins = useMemo(() => {
    const q = coinQuery.trim().toLowerCase();
    if (!q) return coins;
    return coins.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.symbol.toLowerCase().includes(q),
    );
  }, [coins, coinQuery]);

  const filteredNetworks = useMemo(() => {
    const list = selectedCoin?.networks ?? [];
    const q = networkQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (n) =>
        n.networkName.toLowerCase().includes(q) ||
        n.payCurrency.toLowerCase().includes(q),
    );
  }, [selectedCoin, networkQuery]);

  const authHeaders = useCallback(async () => {
    const token = await getToken();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    return headers;
  }, [getToken]);

  useEffect(() => {
    let active = true;
    const loadCoins = async () => {
      setIsLoadingCoins(true);
      setCoinsError('');
      try {
        const res = await fetch(`${apiBase}/deposits/currencies`, { credentials: 'same-origin' });
        const data = (await res.json()) as { coins?: CoinGroup[]; minDepositUsd?: number; error?: string };
        if (!active) return;
        if (!res.ok || !Array.isArray(data.coins)) {
          setCoinsError(data.error || 'Could not load supported cryptocurrencies.');
          return;
        }
        setCoins(data.coins);
        if (typeof data.minDepositUsd === 'number') setMinDepositUsd(data.minDepositUsd);
      } catch {
        if (active) setCoinsError('Could not reach the deposit service.');
      } finally {
        if (active) setIsLoadingCoins(false);
      }
    };
    void loadCoins();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedPayCurrency) return;
    let active = true;
    const loadMinAmount = async () => {
      try {
        const res = await fetch(
          `${apiBase}/deposits/min-amount?currency=${encodeURIComponent(selectedPayCurrency)}`,
          { credentials: 'same-origin' },
        );
        if (!res.ok || !active) return;
        const data = (await res.json()) as { minAmountUsd?: number };
        if (typeof data.minAmountUsd === 'number' && Number.isFinite(data.minAmountUsd)) {
          setMinDepositUsd(Math.max(15, data.minAmountUsd));
        }
      } catch {
        // Keep current minimum amount if check fails.
      }
    };
    void loadMinAmount();
    return () => {
      active = false;
    };
  }, [selectedPayCurrency]);

  useEffect(() => {
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!coinDropdownRef.current?.contains(event.target as Node)) setCoinMenuOpen(false);
      if (!networkDropdownRef.current?.contains(event.target as Node)) setNetworkMenuOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setCoinMenuOpen(false);
        setNetworkMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, []);

  const refreshInvoiceStatus = useCallback(async (paymentId: string) => {
    setIsRefreshingStatus(true);
    try {
      const headers = await authHeaders();
      const res = await fetch(`${apiBase}/deposits/${encodeURIComponent(paymentId)}`, {
        headers,
        credentials: 'same-origin',
      });
      if (!res.ok) return;
      const data = (await res.json()) as { deposit?: DepositInvoice };
      if (data.deposit) setInvoice(data.deposit);
    } finally {
      setIsRefreshingStatus(false);
    }
  }, [authHeaders]);

  useEffect(() => {
    if (!invoice) return;
    if (['finished', 'failed', 'refunded', 'expired'].includes(invoice.status)) return;
    const interval = window.setInterval(() => {
      void refreshInvoiceStatus(invoice.paymentId);
    }, 15000);
    return () => window.clearInterval(interval);
  }, [invoice, refreshInvoiceStatus]);

  const parsedAmount = Number.parseFloat(amountInput);
  const isAmountValid = Number.isFinite(parsedAmount) && parsedAmount >= minDepositUsd;
  const canSubmit = Boolean(selectedCoin && selectedNetwork && isAmountValid && !isCreating && !invoice);

  const handleSelectCoin = (coin: CoinGroup) => {
    setSelectedCoinSymbol(coin.symbol);
    setSelectedPayCurrency(coin.networks[0]?.payCurrency ?? '');
    setCoinMenuOpen(false);
    setCoinQuery('');
    setNetworkQuery('');
    setSubmitError('');
  };

  const handleSelectNetwork = (net: CoinNetworkOption) => {
    setSelectedPayCurrency(net.payCurrency);
    setNetworkMenuOpen(false);
    setNetworkQuery('');
    setSubmitError('');
  };

  const adjustAmount = (delta: number) => {
    const base = Number.isFinite(parsedAmount) ? parsedAmount : minDepositUsd;
    const next = Math.max(minDepositUsd, Math.round((base + delta) * 100) / 100);
    setAmountInput(next.toFixed(2));
  };

  const handleCreateDeposit = async () => {
    if (!selectedCoin || !selectedNetwork || !isAmountValid) return;
    setIsCreating(true);
    setSubmitError('');
    try {
      const headers = await authHeaders();
      const res = await fetch(`${apiBase}/deposits`, {
        method: 'POST',
        headers,
        credentials: 'same-origin',
        body: JSON.stringify({
          payCurrency: selectedNetwork.payCurrency,
          coinSymbol: selectedCoin.symbol,
          coinName: selectedCoin.name,
          networkName: selectedNetwork.networkName,
          amountUsd: parsedAmount,
        }),
      });
      const data = (await res.json()) as { deposit?: DepositInvoice; error?: string };
      if (!res.ok || !data.deposit) {
        setSubmitError(data.error || 'Could not create deposit invoice. Please try again.');
        return;
      }
      setInvoice(data.deposit);
    } catch {
      setSubmitError('Network error while creating deposit invoice.');
    } finally {
      setIsCreating(false);
    }
  };

  const handleCopy = async (field: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      window.setTimeout(() => {
        setCopiedField((current) => (current === field ? null : current));
      }, 1800);
    } catch {
      // Ignore clipboard failures in restricted contexts.
    }
  };

  const invoiceStatus = invoice
    ? STATUS_META[invoice.status] ?? { label: invoice.status, tone: 'pending' as const }
    : null;

  const invoiceLogoUrl = useMemo(() => {
    if (!invoice) return '';
    const coin = coins.find((c) => c.symbol === invoice.coinSymbol);
    const net = coin?.networks.find((n) => n.payCurrency === invoice.payCurrency);
    return net?.logoUrl || coin?.logoUrl || '';
  }, [coins, invoice]);

  return (
    <div className="loofy-deposit" data-testid="account-deposit-page">
      <style>{`
        .loofy-deposit {
          --dep-ink: #f0f1ee;
          --dep-muted: #9a9f9c;
          --dep-dim: #737a76;
          --dep-line: #282c2e;
          --dep-panel: #131517;
          --dep-field: #191c1e;
          --dep-field-hover: #212528;
          --dep-accent: #83e2c2;
          width: 100%;
          color: var(--dep-ink);
        }
        .loofy-deposit * { box-sizing: border-box; }
        .deposit-heading { margin: 0 0 22px; }
        .deposit-title {
          margin: 0;
          color: var(--dep-ink);
          font-family: 'Manrope', sans-serif;
          font-size: 28px;
          font-weight: 750;
          letter-spacing: -.045em;
          line-height: 1.2;
        }
        .deposit-subtitle { margin: 5px 0 0; color: var(--dep-muted); font-size: 14px; line-height: 1.45; }
        .deposit-layout {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: 18px;
          width: min(860px, 100%);
          margin: 22px auto 0;
          align-items: start;
        }
        .deposit-layout.has-invoice {
          grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
          width: min(1120px, 100%);
        }
        .deposit-card {
          border: 1px solid var(--dep-line);
          border-radius: 12px;
          background: var(--dep-panel);
          padding: 20px;
        }
        .deposit-method-row {
          display: flex;
          align-items: center;
          gap: 9px;
          margin-bottom: 18px;
        }
        .deposit-method {
          display: inline-flex;
          min-height: 36px;
          align-items: center;
          gap: 8px;
          border: 1px solid #e6e7e5;
          border-radius: 8px;
          background: #f0f1ef;
          padding: 0 14px;
          color: #17191a;
          font: inherit;
          font-size: 13px;
          font-weight: 700;
        }
        .deposit-field { margin-top: 14px; position: relative; }
        .deposit-label {
          display: block;
          margin-bottom: 7px;
          color: var(--dep-ink);
          font-size: 12px;
          font-weight: 650;
        }
        .deposit-select-trigger {
          display: flex;
          width: 100%;
          min-height: 40px;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          border: 1px solid var(--dep-line);
          border-radius: 7px;
          background: var(--dep-field);
          padding: 0 12px;
          color: var(--dep-ink);
          font: inherit;
          font-size: 13px;
          text-align: left;
          cursor: pointer;
          transition: border-color .15s ease, background-color .15s ease;
        }
        .deposit-select-trigger:hover:not(:disabled) {
          border-color: #3d4346;
          background: var(--dep-field-hover);
        }
        .deposit-select-trigger:disabled {
          cursor: not-allowed;
          opacity: .65;
        }
        .deposit-select-value {
          display: flex;
          min-width: 0;
          align-items: center;
          gap: 9px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .deposit-select-placeholder { color: var(--dep-muted); }
        .deposit-coin-logo {
          width: 20px;
          height: 20px;
          border-radius: 50%;
          object-fit: contain;
          flex: 0 0 auto;
        }
        .deposit-coin-fallback {
          display: grid;
          width: 20px;
          height: 20px;
          flex: 0 0 auto;
          place-items: center;
          border-radius: 50%;
          background: #2c3134;
          color: var(--dep-ink);
          font-size: 8px;
          font-weight: 700;
        }
        .deposit-dropdown {
          position: absolute;
          top: calc(100% + 6px);
          left: 0;
          right: 0;
          z-index: 40;
          border: 1px solid #34393c;
          border-radius: 8px;
          background: #141618;
          box-shadow: 0 18px 44px rgba(0, 0, 0, .55);
          overflow: hidden;
        }
        .deposit-search-wrap {
          display: flex;
          align-items: center;
          gap: 8px;
          border-bottom: 1px solid var(--dep-line);
          padding: 9px 11px;
          color: var(--dep-muted);
        }
        .deposit-search-input {
          width: 100%;
          border: 0;
          background: transparent;
          color: var(--dep-ink);
          font: inherit;
          font-size: 13px;
          outline: none;
        }
        .deposit-search-input::placeholder { color: var(--dep-dim); }
        .deposit-options {
          max-height: 245px;
          overflow-y: auto;
          padding: 5px;
        }
        .deposit-option {
          display: flex;
          width: 100%;
          align-items: center;
          justify-content: space-between;
          gap: 9px;
          border: 0;
          border-radius: 6px;
          background: transparent;
          padding: 8px 10px;
          color: var(--dep-ink);
          font: inherit;
          font-size: 13px;
          text-align: left;
          cursor: pointer;
        }
        .deposit-option:hover, .deposit-option.is-active {
          background: #23272a;
        }
        .deposit-option-left {
          display: flex;
          min-width: 0;
          align-items: center;
          gap: 9px;
        }
        .deposit-option-empty {
          padding: 14px 10px;
          color: var(--dep-muted);
          font-size: 12px;
          text-align: center;
        }
        .deposit-presets {
          display: flex;
          flex-wrap: wrap;
          gap: 7px;
          margin-bottom: 10px;
        }
        .deposit-preset {
          min-height: 32px;
          border: 1px solid var(--dep-line);
          border-radius: 7px;
          background: var(--dep-field);
          padding: 0 12px;
          color: var(--dep-ink);
          font: inherit;
          font-size: 12px;
          font-weight: 650;
          cursor: pointer;
          transition: background-color .15s ease, border-color .15s ease, color .15s ease;
        }
        .deposit-preset:hover:not(:disabled) { border-color: #464c50; background: var(--dep-field-hover); }
        .deposit-preset.is-selected {
          border-color: #e6e7e5;
          background: #f0f1ef;
          color: #161819;
        }
        .deposit-preset:disabled { cursor: not-allowed; opacity: .65; }
        .deposit-stepper {
          display: grid;
          grid-template-columns: 40px minmax(0, 1fr) 40px;
          align-items: stretch;
          border: 1px solid var(--dep-line);
          border-radius: 7px;
          background: var(--dep-field);
          overflow: hidden;
        }
        .deposit-step-btn {
          display: grid;
          place-items: center;
          border: 0;
          background: transparent;
          color: var(--dep-muted);
          cursor: pointer;
        }
        .deposit-step-btn:hover:not(:disabled) { background: var(--dep-field-hover); color: var(--dep-ink); }
        .deposit-step-btn:disabled { cursor: not-allowed; opacity: .5; }
        .deposit-amount-input {
          width: 100%;
          min-height: 40px;
          border: 0;
          border-right: 1px solid var(--dep-line);
          border-left: 1px solid var(--dep-line);
          background: transparent;
          color: var(--dep-ink);
          font: inherit;
          font-size: 14px;
          font-weight: 650;
          text-align: center;
          outline: none;
        }
        .deposit-min-note {
          margin: 8px 0 0;
          color: var(--dep-muted);
          font-size: 12px;
        }
        .deposit-error {
          display: flex;
          align-items: flex-start;
          gap: 8px;
          margin-top: 12px;
          border: 1px solid rgba(239, 68, 68, .35);
          border-radius: 7px;
          background: rgba(239, 68, 68, .1);
          padding: 10px 12px;
          color: #fca5a5;
          font-size: 12px;
          line-height: 1.45;
        }
        .deposit-error svg { flex: 0 0 auto; margin-top: 1px; }
        .deposit-submit {
          display: inline-flex;
          width: 100%;
          min-height: 42px;
          align-items: center;
          justify-content: center;
          gap: 8px;
          margin-top: 16px;
          border: 1px solid #e6e7e5;
          border-radius: 7px;
          background: #f0f1ef;
          color: #161819;
          font: inherit;
          font-size: 13px;
          font-weight: 700;
          cursor: pointer;
          transition: background-color .15s ease, opacity .15s ease;
        }
        .deposit-submit:hover:not(:disabled) { background: #ffffff; }
        .deposit-submit:disabled {
          border-color: #363a3c;
          background: #5c6062;
          color: #1c1e1f;
          cursor: not-allowed;
          opacity: .75;
        }

        /* Invoice card */
        .invoice-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 16px;
        }
        .invoice-title-group {
          display: flex;
          align-items: center;
          gap: 9px;
          min-width: 0;
        }
        .invoice-title {
          margin: 0;
          color: var(--dep-ink);
          font-family: 'Manrope', sans-serif;
          font-size: 18px;
          font-weight: 750;
          letter-spacing: -.03em;
        }
        .invoice-new-btn {
          display: inline-flex;
          min-height: 32px;
          align-items: center;
          gap: 6px;
          border: 1px solid var(--dep-line);
          border-radius: 7px;
          background: var(--dep-field);
          padding: 0 11px;
          color: var(--dep-ink);
          font: inherit;
          font-size: 12px;
          font-weight: 650;
          cursor: pointer;
          white-space: nowrap;
        }
        .invoice-new-btn:hover { border-color: #464c50; background: var(--dep-field-hover); }
        .invoice-summary {
          border: 1px solid var(--dep-line);
          border-radius: 9px;
          background: #171a1c;
          padding: 13px 14px;
          display: grid;
          gap: 9px;
        }
        .invoice-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          font-size: 12px;
        }
        .invoice-row-label { color: var(--dep-muted); }
        .invoice-row-val {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          color: var(--dep-ink);
          font-weight: 650;
          text-align: right;
        }
        .invoice-status-pill {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          border-radius: 999px;
          padding: 3px 9px;
          font-size: 11px;
          font-weight: 650;
        }
        .invoice-status-pill.is-pending { background: rgba(245, 158, 11, .14); color: #fbbf24; }
        .invoice-status-pill.is-success { background: rgba(34, 197, 94, .16); color: #4ade80; }
        .invoice-status-pill.is-danger { background: rgba(239, 68, 68, .15); color: #f87171; }
        .invoice-copy-field { margin-top: 13px; }
        .invoice-copy-row {
          display: flex;
          align-items: stretch;
          gap: 8px;
        }
        .invoice-readonly {
          width: 100%;
          min-width: 0;
          min-height: 38px;
          border: 1px solid var(--dep-line);
          border-radius: 7px;
          background: var(--dep-field);
          padding: 0 11px;
          color: var(--dep-ink);
          font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 12px;
          outline: none;
        }
        .invoice-copy-btn {
          display: grid;
          width: 38px;
          height: 38px;
          flex: 0 0 auto;
          place-items: center;
          border: 1px solid var(--dep-line);
          border-radius: 7px;
          background: var(--dep-field);
          color: var(--dep-ink);
          cursor: pointer;
        }
        .invoice-copy-btn:hover { border-color: #464c50; background: var(--dep-field-hover); }
        .invoice-inline-copy {
          display: inline-grid;
          place-items: center;
          border: 0;
          background: transparent;
          color: var(--dep-muted);
          padding: 2px;
          cursor: pointer;
        }
        .invoice-inline-copy:hover { color: var(--dep-ink); }
        .invoice-qr-box {
          margin-top: 14px;
          display: grid;
          place-items: center;
          border: 1px solid var(--dep-line);
          border-radius: 9px;
          background: #171a1c;
          padding: 16px;
        }
        .invoice-qr-frame {
          background: #ffffff;
          padding: 10px;
          border-radius: 8px;
          display: inline-flex;
        }
        .invoice-warning {
          margin-top: 14px;
          border: 1px solid rgba(217, 119, 6, .42);
          border-radius: 8px;
          background: rgba(180, 83, 9, .14);
          padding: 11px 13px;
          color: #fcd34d;
          font-size: 12px;
          line-height: 1.5;
        }
        .invoice-warning strong { color: #fde68a; }
        .deposit-spin { animation: dep-spin .9s linear infinite; }
        @keyframes dep-spin { to { transform: rotate(360deg); } }

        .account-light .loofy-deposit {
          --dep-ink: #1e2421;
          --dep-muted: #4c5751;
          --dep-dim: #66706a;
          --dep-line: #d6dcd8;
          --dep-panel: #fbfcfa;
          --dep-field: #f1f4f2;
          --dep-field-hover: #e8edea;
        }
        .account-light .deposit-method,
        .account-light .deposit-preset.is-selected,
        .account-light .deposit-submit {
          border-color: #1f2522;
          background: #1f2522;
          color: #ffffff;
        }
        .account-light .deposit-submit:hover:not(:disabled) { background: #313935; }
        .account-light .deposit-submit:disabled {
          border-color: #cfd6d2;
          background: #dce2de;
          color: #6b7570;
        }
        .account-light .deposit-dropdown {
          border-color: #cfd6d2;
          background: #fbfcfa;
          box-shadow: 0 16px 38px rgba(30, 38, 33, .14);
        }
        .account-light .deposit-option:hover,
        .account-light .deposit-option.is-active { background: #e9eeeb; }
        .account-light .invoice-summary,
        .account-light .invoice-qr-box { background: #f3f6f4; }
        .account-light .invoice-warning {
          border-color: rgba(180, 83, 9, .35);
          background: #fef3c7;
          color: #92400e;
        }
        .account-light .invoice-warning strong { color: #78350f; }
        .account-light .deposit-error {
          background: #fef2f2;
          color: #b91c1c;
        }

        @media (max-width: 920px) {
          .deposit-layout.has-invoice { grid-template-columns: minmax(0, 1fr); }
        }
        @media (max-width: 540px) {
          .deposit-title { font-size: 25px; }
          .deposit-card { padding: 15px; }
          .invoice-header { flex-wrap: wrap; }
        }
      `}</style>

      <header className="deposit-heading">
        <h1 className="deposit-title" data-testid="text-deposit-title">Deposit</h1>
        <p className="deposit-subtitle">Deposit funds to your account</p>
      </header>

      <div className={`deposit-layout${invoice ? ' has-invoice' : ''}`}>
        <section className="deposit-card" aria-label="Cryptocurrency deposit" data-testid="panel-deposit-form">
          <div className="deposit-method-row">
            <span className="deposit-method" data-testid="method-crypto">
              <Coins size={15} aria-hidden="true" />
              Crypto
            </span>
          </div>

          <div className="deposit-field" ref={coinDropdownRef}>
            <label className="deposit-label" htmlFor="deposit-coin-trigger">Coin</label>
            <button
              id="deposit-coin-trigger"
              type="button"
              className="deposit-select-trigger"
              disabled={isLoadingCoins || Boolean(invoice)}
              onClick={() => {
                setCoinMenuOpen((open) => !open);
                setNetworkMenuOpen(false);
              }}
              aria-expanded={coinMenuOpen}
              data-testid="select-coin-trigger"
            >
              <span className="deposit-select-value">
                {selectedCoin ? (
                  <>
                    <CoinBadge logoUrl={selectedCoin.logoUrl} symbol={selectedCoin.symbol} />
                    <span>{selectedCoin.name} ({selectedCoin.symbol})</span>
                  </>
                ) : (
                  <span className="deposit-select-placeholder">
                    {isLoadingCoins ? 'Loading coins...' : 'Select coin...'}
                  </span>
                )}
              </span>
              <ChevronDown size={15} aria-hidden="true" />
            </button>

            {coinMenuOpen && (
              <div className="deposit-dropdown" role="listbox" aria-label="Select cryptocurrency">
                <div className="deposit-search-wrap">
                  <Search size={14} aria-hidden="true" />
                  <input
                    type="text"
                    className="deposit-search-input"
                    placeholder="Search coin..."
                    value={coinQuery}
                    onChange={(e) => setCoinQuery(e.target.value)}
                    autoFocus
                    data-testid="input-search-coin"
                  />
                </div>
                <div className="deposit-options">
                  {filteredCoins.length === 0 ? (
                    <div className="deposit-option-empty">No matching coins</div>
                  ) : (
                    filteredCoins.map((coin) => (
                      <button
                        key={coin.symbol}
                        type="button"
                        role="option"
                        aria-selected={coin.symbol === selectedCoinSymbol}
                        className={`deposit-option${coin.symbol === selectedCoinSymbol ? ' is-active' : ''}`}
                        onClick={() => handleSelectCoin(coin)}
                        data-testid={`option-coin-${coin.symbol.toLowerCase()}`}
                      >
                        <span className="deposit-option-left">
                          <CoinBadge logoUrl={coin.logoUrl} symbol={coin.symbol} />
                          <span>{coin.name} ({coin.symbol})</span>
                        </span>
                        {coin.symbol === selectedCoinSymbol && <Check size={14} aria-hidden="true" />}
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="deposit-field" ref={networkDropdownRef}>
            <label className="deposit-label" htmlFor="deposit-network-trigger">Network</label>
            <button
              id="deposit-network-trigger"
              type="button"
              className="deposit-select-trigger"
              disabled={!selectedCoin || Boolean(invoice)}
              onClick={() => {
                setNetworkMenuOpen((open) => !open);
                setCoinMenuOpen(false);
              }}
              aria-expanded={networkMenuOpen}
              data-testid="select-network-trigger"
            >
              <span className="deposit-select-value">
                {selectedNetwork ? (
                  <span>{selectedNetwork.networkName}</span>
                ) : (
                  <span className="deposit-select-placeholder">Select network...</span>
                )}
              </span>
              <ChevronDown size={15} aria-hidden="true" />
            </button>

            {networkMenuOpen && selectedCoin && (
              <div className="deposit-dropdown" role="listbox" aria-label="Select network">
                <div className="deposit-search-wrap">
                  <Search size={14} aria-hidden="true" />
                  <input
                    type="text"
                    className="deposit-search-input"
                    placeholder="Search network..."
                    value={networkQuery}
                    onChange={(e) => setNetworkQuery(e.target.value)}
                    autoFocus
                    data-testid="input-search-network"
                  />
                </div>
                <div className="deposit-options">
                  {filteredNetworks.length === 0 ? (
                    <div className="deposit-option-empty">No matching networks</div>
                  ) : (
                    filteredNetworks.map((net) => (
                      <button
                        key={net.payCurrency}
                        type="button"
                        role="option"
                        aria-selected={net.payCurrency === selectedPayCurrency}
                        className={`deposit-option${net.payCurrency === selectedPayCurrency ? ' is-active' : ''}`}
                        onClick={() => handleSelectNetwork(net)}
                        data-testid={`option-network-${net.payCurrency}`}
                      >
                        <span>{net.networkName}</span>
                        {net.payCurrency === selectedPayCurrency && <Check size={14} aria-hidden="true" />}
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="deposit-field">
            <label className="deposit-label" htmlFor="deposit-amount">Amount (USD)</label>
            <div className="deposit-presets">
              {PRESET_AMOUNTS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  disabled={Boolean(invoice)}
                  className={`deposit-preset${parsedAmount === preset ? ' is-selected' : ''}`}
                  onClick={() => setAmountInput(preset.toFixed(2))}
                  data-testid={`preset-amount-${preset}`}
                >
                  ${preset}
                </button>
              ))}
            </div>

            <div className="deposit-stepper">
              <button
                type="button"
                className="deposit-step-btn"
                disabled={Boolean(invoice) || (Number.isFinite(parsedAmount) && parsedAmount <= minDepositUsd)}
                onClick={() => adjustAmount(-5)}
                aria-label="Decrease amount"
                data-testid="button-amount-minus"
              >
                <Minus size={14} aria-hidden="true" />
              </button>
              <input
                id="deposit-amount"
                type="number"
                min={minDepositUsd}
                step="0.01"
                disabled={Boolean(invoice)}
                className="deposit-amount-input"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                onBlur={() => {
                  if (Number.isFinite(parsedAmount)) {
                    setAmountInput(Math.max(minDepositUsd, parsedAmount).toFixed(2));
                  } else {
                    setAmountInput(minDepositUsd.toFixed(2));
                  }
                }}
                data-testid="input-deposit-amount"
              />
              <button
                type="button"
                className="deposit-step-btn"
                disabled={Boolean(invoice)}
                onClick={() => adjustAmount(5)}
                aria-label="Increase amount"
                data-testid="button-amount-plus"
              >
                <Plus size={14} aria-hidden="true" />
              </button>
            </div>
            <p className="deposit-min-note">Minimum deposit: ${minDepositUsd.toFixed(2)}</p>
          </div>

          {(coinsError || submitError) && (
            <div className="deposit-error" role="alert" data-testid="deposit-error">
              <AlertCircle size={15} aria-hidden="true" />
              <span>{submitError || coinsError}</span>
            </div>
          )}

          <button
            type="button"
            className="deposit-submit"
            disabled={!canSubmit}
            onClick={() => void handleCreateDeposit()}
            data-testid="button-create-deposit"
          >
            {isCreating ? (
              <>
                <Loader2 size={15} className="deposit-spin" aria-hidden="true" />
                Creating Deposit...
              </>
            ) : invoice ? (
              'Invoice Created'
            ) : (
              'Create Deposit'
            )}
          </button>
        </section>

        {invoice && (
          <section className="deposit-card" aria-label="Deposit invoice" data-testid="panel-deposit-invoice">
            <div className="invoice-header">
              <div className="invoice-title-group">
                <CoinBadge logoUrl={invoiceLogoUrl} symbol={invoice.coinSymbol} />
                {invoiceStatus?.tone === 'success' ? (
                  <CheckCircle2 size={17} color="#4ade80" aria-hidden="true" />
                ) : (
                  <Clock3 size={17} color="#83e2c2" aria-hidden="true" />
                )}
                <h2 className="invoice-title">Deposit Invoice</h2>
              </div>
              <button
                type="button"
                className="invoice-new-btn"
                onClick={() => {
                  setInvoice(null);
                  setSubmitError('');
                }}
                data-testid="button-new-invoice"
              >
                <Plus size={13} aria-hidden="true" />
                Make New Invoice
              </button>
            </div>

            <div className="invoice-summary">
              <div className="invoice-row">
                <span className="invoice-row-label">Currency:</span>
                <span className="invoice-row-val">{invoice.priceCurrency}</span>
              </div>
              <div className="invoice-row">
                <span className="invoice-row-label">Network:</span>
                <span className="invoice-row-val">{invoice.networkName}</span>
              </div>
              <div className="invoice-row">
                <span className="invoice-row-label">Coin:</span>
                <span className="invoice-row-val">
                  <CoinBadge logoUrl={invoiceLogoUrl} symbol={invoice.coinSymbol} />
                  {invoice.coinSymbol}
                </span>
              </div>
              <div className="invoice-row">
                <span className="invoice-row-label">Amount:</span>
                <span className="invoice-row-val">${invoice.priceAmount.toFixed(2)}</span>
              </div>
              <div className="invoice-row">
                <span className="invoice-row-label">Pay Amount:</span>
                <span className="invoice-row-val">
                  {invoice.payAmount} {invoice.coinSymbol}
                  <button
                    type="button"
                    className="invoice-inline-copy"
                    aria-label="Copy pay amount"
                    onClick={() => void handleCopy('payAmountInline', invoice.payAmount)}
                  >
                    {copiedField === 'payAmountInline' ? <Check size={13} /> : <Copy size={13} />}
                  </button>
                </span>
              </div>
              <div className="invoice-row">
                <span className="invoice-row-label">Track ID:</span>
                <span className="invoice-row-val" data-testid="text-invoice-track-id">{invoice.paymentId}</span>
              </div>
              <div className="invoice-row">
                <span className="invoice-row-label">Status:</span>
                <span className="invoice-row-val">
                  <span className={`invoice-status-pill is-${invoiceStatus?.tone ?? 'pending'}`} data-testid="text-invoice-status">
                    {invoiceStatus?.label ?? invoice.status}
                  </span>
                  <button
                    type="button"
                    className="invoice-inline-copy"
                    aria-label="Refresh deposit status"
                    disabled={isRefreshingStatus}
                    onClick={() => void refreshInvoiceStatus(invoice.paymentId)}
                    data-testid="button-refresh-invoice"
                  >
                    <RefreshCw size={13} className={isRefreshingStatus ? 'deposit-spin' : undefined} />
                  </button>
                </span>
              </div>
              {invoice.expiresAt && (
                <div className="invoice-row">
                  <span className="invoice-row-label">Expires:</span>
                  <span className="invoice-row-val">
                    {new Date(invoice.expiresAt).toLocaleString()}
                  </span>
                </div>
              )}
            </div>

            <div className="invoice-copy-field">
              <label className="deposit-label" htmlFor="invoice-address">Deposit Address</label>
              <div className="invoice-copy-row">
                <input
                  id="invoice-address"
                  className="invoice-readonly"
                  value={invoice.payAddress}
                  readOnly
                  data-testid="input-invoice-address"
                />
                <button
                  type="button"
                  className="invoice-copy-btn"
                  aria-label="Copy deposit address"
                  onClick={() => void handleCopy('address', invoice.payAddress)}
                  data-testid="button-copy-address"
                >
                  {copiedField === 'address' ? <Check size={15} /> : <Copy size={15} />}
                </button>
              </div>
            </div>

            {invoice.payinExtraId && (
              <div className="invoice-copy-field">
                <label className="deposit-label" htmlFor="invoice-memo">Memo / Destination Tag</label>
                <div className="invoice-copy-row">
                  <input
                    id="invoice-memo"
                    className="invoice-readonly"
                    value={invoice.payinExtraId}
                    readOnly
                    data-testid="input-invoice-memo"
                  />
                  <button
                    type="button"
                    className="invoice-copy-btn"
                    aria-label="Copy memo or tag"
                    onClick={() => void handleCopy('memo', invoice.payinExtraId || '')}
                  >
                    {copiedField === 'memo' ? <Check size={15} /> : <Copy size={15} />}
                  </button>
                </div>
              </div>
            )}

            <div className="invoice-copy-field">
              <label className="deposit-label" htmlFor="invoice-pay-amount">Pay Amount</label>
              <div className="invoice-copy-row">
                <input
                  id="invoice-pay-amount"
                  className="invoice-readonly"
                  value={`${invoice.payAmount} ${invoice.coinSymbol}`}
                  readOnly
                  data-testid="input-invoice-pay-amount"
                />
                <button
                  type="button"
                  className="invoice-copy-btn"
                  aria-label="Copy pay amount"
                  onClick={() => void handleCopy('payAmount', invoice.payAmount)}
                  data-testid="button-copy-pay-amount"
                >
                  {copiedField === 'payAmount' ? <Check size={15} /> : <Copy size={15} />}
                </button>
              </div>
            </div>

            <div className="invoice-copy-field">
              <span className="deposit-label">QR Code</span>
              <div className="invoice-qr-box" data-testid="invoice-qr-code">
                <div className="invoice-qr-frame">
                  <QRCodeSVG value={invoice.payAddress} size={172} level="M" />
                </div>
              </div>
            </div>

            <div className="invoice-warning" role="note">
              <strong>Important:</strong> Only send {invoice.coinSymbol} to this address on the{' '}
              {invoice.networkName} network. Sending other cryptocurrencies or using the wrong
              network may result in permanent loss.
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
