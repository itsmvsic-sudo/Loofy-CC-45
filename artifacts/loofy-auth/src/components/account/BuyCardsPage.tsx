import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '@clerk/react';
import { Link } from 'wouter';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  CreditCard,
  Filter,
  Info,
  Loader2,
  RefreshCw,
  Search,
  ShoppingCart,
  Wallet,
  X,
} from 'lucide-react';

type GiftCardItem = {
  id: number;
  sku: string;
  cardNumber: string;
  bin: string;
  issuer: string;
  city: string;
  state: string;
  zip: string;
  name: string;
  brand: string;
  cardType: string;
  denominationUsd: number;
  activationFeeUsd: number;
  priceUsd: number;
  region: string;
  currency: string;
  delivery: string;
  base: string;
  stock: number;
  refundable: boolean;
  description: string;
};

type BaseSummary = {
  name: string;
  count: number;
};

type PurchaseOrder = {
  id: number;
  orderCode: string;
  cardId: number;
  sku: string;
  cardName: string;
  brand: string;
  denominationUsd: number;
  unitPriceUsd: number;
  quantity: number;
  totalPriceUsd: number;
  status: string;
  createdAt: string;
};

type ColumnKey =
  | 'cardNumber'
  | 'bin'
  | 'issuer'
  | 'brand'
  | 'cardType'
  | 'city'
  | 'state'
  | 'zip'
  | 'region'
  | 'price';

const ALL_COLUMNS: Array<{ key: ColumnKey; label: string }> = [
  { key: 'cardNumber', label: 'Card Number' },
  { key: 'bin', label: 'BIN' },
  { key: 'issuer', label: 'Issuer' },
  { key: 'brand', label: 'Brand' },
  { key: 'cardType', label: 'Type' },
  { key: 'city', label: 'City' },
  { key: 'state', label: 'State' },
  { key: 'zip', label: 'ZIP' },
  { key: 'region', label: 'Region' },
  { key: 'price', label: 'Price' },
];

type BuyCardsPageProps = {
  balanceUsd: number | null;
  onBalanceUpdated: () => void;
};

const apiBase = `${import.meta.env.BASE_URL}api`;

function formatUsd(value: number): string {
  return `$${value.toFixed(2)}`;
}

export function BuyCardsPage({ balanceUsd, onBalanceUpdated }: BuyCardsPageProps) {
  const { getToken } = useAuth();
  const [cards, setCards] = useState<GiftCardItem[]>([]);
  const [bases, setBases] = useState<BaseSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBase, setSelectedBase] = useState('ALL');
  const [isBaseMenuOpen, setIsBaseMenuOpen] = useState(false);

  const [isFiltersOpen, setIsFiltersOpen] = useState(false);
  const [regionFilter, setRegionFilter] = useState('ALL');
  const [stateFilter, setStateFilter] = useState('ALL');
  const [zipFilter, setZipFilter] = useState('');
  const [binFilter, setBinFilter] = useState('');
  const [brandFilter, setBrandFilter] = useState('ALL');
  const [issuerFilter, setIssuerFilter] = useState('ALL');
  const [refundableFilter, setRefundableFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [denominationFilter, setDenominationFilter] = useState('ALL');
  const [deliveryFilter, setDeliveryFilter] = useState('ALL');
  const [currencyFilter, setCurrencyFilter] = useState('ALL');

  const [isColumnsMenuOpen, setIsColumnsMenuOpen] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Record<ColumnKey, boolean>>({
    cardNumber: true,
    bin: true,
    issuer: true,
    brand: true,
    cardType: true,
    city: true,
    state: true,
    zip: true,
    region: true,
    price: true,
  });

  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [infoCard, setInfoCard] = useState<GiftCardItem | null>(null);
  const [checkoutCards, setCheckoutCards] = useState<GiftCardItem[] | null>(null);
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [purchaseError, setPurchaseError] = useState('');
  const [completedOrders, setCompletedOrders] = useState<PurchaseOrder[] | null>(null);

  const baseMenuRef = useRef<HTMLDivElement>(null);
  const columnsMenuRef = useRef<HTMLDivElement>(null);

  const loadCards = useCallback(async () => {
    setIsLoading(true);
    setLoadError('');
    try {
      const token = await getToken();
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(`${apiBase}/gift-cards`, {
        headers,
        credentials: 'same-origin',
      });
      const data = (await res.json()) as {
        cards?: GiftCardItem[];
        bases?: BaseSummary[];
        error?: string;
      };
      if (!res.ok || !Array.isArray(data.cards)) {
        setLoadError(data.error || 'Could not load Vanilla prepaid gift cards.');
        return;
      }
      setCards(data.cards);
      setBases(Array.isArray(data.bases) ? data.bases : []);
    } catch {
      setLoadError('Network error while loading gift cards.');
    } finally {
      setIsLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    void loadCards();
  }, [loadCards]);

  useEffect(() => {
    const handleOutsideClick = (event: PointerEvent) => {
      if (!baseMenuRef.current?.contains(event.target as Node)) {
        setIsBaseMenuOpen(false);
      }
      if (!columnsMenuRef.current?.contains(event.target as Node)) {
        setIsColumnsMenuOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsBaseMenuOpen(false);
        setIsColumnsMenuOpen(false);
        setIsFiltersOpen(false);
        setInfoCard(null);
        if (!isPurchasing) setCheckoutCards(null);
      }
    };
    document.addEventListener('pointerdown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('pointerdown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isPurchasing]);

  const denominations = useMemo(() => {
    const unique = Array.from(new Set(cards.map((c) => c.denominationUsd)));
    return unique.sort((a, b) => a - b);
  }, [cards]);

  const regions = useMemo(() => {
    return Array.from(new Set(cards.map((c) => c.region))).sort();
  }, [cards]);

  const issuers = useMemo(() => {
    return Array.from(new Set(cards.map((c) => c.issuer).filter(Boolean))).sort();
  }, [cards]);

  const states = useMemo(() => {
    return Array.from(new Set(cards.map((c) => c.state).filter(Boolean))).sort();
  }, [cards]);

  const deliveries = useMemo(() => {
    return Array.from(new Set(cards.map((c) => c.delivery).filter(Boolean))).sort();
  }, [cards]);

  const currencies = useMemo(() => {
    return Array.from(new Set(cards.map((c) => c.currency).filter(Boolean))).sort();
  }, [cards]);

  const filteredCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const compactQ = q.replace(/\s+/g, '');
    const zipQ = zipFilter.trim().toLowerCase().replace(/\s+/g, '');
    const binTokens = binFilter
      .split(',')
      .map((part) => part.trim().replace(/\s+/g, '').toLowerCase())
      .filter(Boolean);

    return cards.filter((card) => {
      if (selectedBase !== 'ALL' && card.base !== selectedBase) return false;
      if (regionFilter !== 'ALL' && card.region !== regionFilter) return false;
      if (stateFilter !== 'ALL' && card.state !== stateFilter) return false;
      if (zipQ && !card.zip.toLowerCase().replace(/\s+/g, '').includes(zipQ)) return false;
      if (binTokens.length > 0) {
        const cardBin = card.bin.toLowerCase();
        const matchesAnyBin = binTokens.some((token) => cardBin.startsWith(token) || cardBin.includes(token));
        if (!matchesAnyBin) return false;
      }
      if (brandFilter !== 'ALL' && card.brand !== brandFilter) return false;
      if (issuerFilter !== 'ALL' && card.issuer !== issuerFilter) return false;
      if (refundableFilter === 'YES' && !card.refundable) return false;
      if (refundableFilter === 'NO' && card.refundable) return false;
      if (typeFilter !== 'ALL' && card.cardType !== typeFilter) return false;
      if (denominationFilter !== 'ALL' && card.denominationUsd !== Number(denominationFilter)) {
        return false;
      }
      if (deliveryFilter !== 'ALL' && card.delivery !== deliveryFilter) return false;
      if (currencyFilter !== 'ALL' && card.currency !== currencyFilter) return false;
      if (!q) return true;
      return (
        card.cardNumber.toLowerCase().includes(q) ||
        card.cardNumber.replace(/\s+/g, '').toLowerCase().includes(compactQ) ||
        card.bin.toLowerCase().includes(compactQ) ||
        card.issuer.toLowerCase().includes(q) ||
        card.city.toLowerCase().includes(q) ||
        card.state.toLowerCase().includes(q) ||
        card.zip.toLowerCase().includes(q) ||
        card.zip.replace(/\s+/g, '').toLowerCase().includes(compactQ) ||
        card.name.toLowerCase().includes(q) ||
        card.sku.toLowerCase().includes(q) ||
        card.brand.toLowerCase().includes(q) ||
        card.base.toLowerCase().includes(q) ||
        card.region.toLowerCase().includes(q) ||
        card.delivery.toLowerCase().includes(q) ||
        String(card.denominationUsd).includes(q)
      );
    });
  }, [
    cards,
    searchQuery,
    selectedBase,
    regionFilter,
    stateFilter,
    zipFilter,
    binFilter,
    brandFilter,
    issuerFilter,
    refundableFilter,
    typeFilter,
    denominationFilter,
    deliveryFilter,
    currencyFilter,
  ]);

  const activeFilterCount =
    (regionFilter !== 'ALL' ? 1 : 0) +
    (stateFilter !== 'ALL' ? 1 : 0) +
    (zipFilter.trim() !== '' ? 1 : 0) +
    (binFilter.trim() !== '' ? 1 : 0) +
    (brandFilter !== 'ALL' ? 1 : 0) +
    (issuerFilter !== 'ALL' ? 1 : 0) +
    (refundableFilter !== 'ALL' ? 1 : 0) +
    (typeFilter !== 'ALL' ? 1 : 0) +
    (denominationFilter !== 'ALL' ? 1 : 0) +
    (deliveryFilter !== 'ALL' ? 1 : 0) +
    (currencyFilter !== 'ALL' ? 1 : 0);

  const resetAllFilters = () => {
    setRegionFilter('ALL');
    setStateFilter('ALL');
    setZipFilter('');
    setBinFilter('');
    setBrandFilter('ALL');
    setIssuerFilter('ALL');
    setRefundableFilter('ALL');
    setTypeFilter('ALL');
    setDenominationFilter('ALL');
    setDeliveryFilter('ALL');
    setCurrencyFilter('ALL');
  };

  const visibleColumnCount = Object.values(visibleColumns).filter(Boolean).length + 2;

  const allFilteredSelected =
    filteredCards.length > 0 && filteredCards.every((card) => selectedIds.has(card.id));

  const selectedCardObjects = useMemo(
    () => cards.filter((c) => selectedIds.has(c.id) && c.stock > 0),
    [cards, selectedIds],
  );

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      const next = new Set(selectedIds);
      for (const card of filteredCards) next.delete(card.id);
      setSelectedIds(next);
    } else {
      const next = new Set(selectedIds);
      for (const card of filteredCards) {
        if (card.stock > 0) next.add(card.id);
      }
      setSelectedIds(next);
    }
  };

  const toggleRow = (cardId: number) => {
    const next = new Set(selectedIds);
    if (next.has(cardId)) next.delete(cardId);
    else next.add(cardId);
    setSelectedIds(next);
  };

  const toggleColumn = (key: ColumnKey) => {
    setVisibleColumns((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      const anyVisible = Object.values(next).some(Boolean);
      return anyVisible ? next : prev;
    });
  };

  const openCheckout = (items: GiftCardItem[]) => {
    setPurchaseError('');
    setCompletedOrders(null);
    setCheckoutCards(items);
  };

  const checkoutTotalUsd = useMemo(() => {
    if (!checkoutCards) return 0;
    return (
      Math.round(checkoutCards.reduce((sum, item) => sum + item.priceUsd, 0) * 100) / 100
    );
  }, [checkoutCards]);

  const hasEnoughBalance =
    balanceUsd !== null && balanceUsd >= checkoutTotalUsd;

  const confirmPurchase = async () => {
    if (!checkoutCards || checkoutCards.length === 0 || isPurchasing) return;
    setIsPurchasing(true);
    setPurchaseError('');
    try {
      const token = await getToken();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(`${apiBase}/gift-cards/purchase`, {
        method: 'POST',
        headers,
        credentials: 'same-origin',
        body: JSON.stringify({
          items: checkoutCards.map((c) => ({ cardId: c.id, quantity: 1 })),
        }),
      });
      const data = (await res.json()) as {
        orders?: PurchaseOrder[];
        error?: string;
      };
      if (!res.ok || !Array.isArray(data.orders)) {
        setPurchaseError(data.error || 'Could not complete purchase.');
        return;
      }
      setCompletedOrders(data.orders);
      setSelectedIds((prev) => {
        const next = new Set(prev);
        for (const c of checkoutCards) next.delete(c.id);
        return next;
      });
      onBalanceUpdated();
      void loadCards();
    } catch {
      setPurchaseError('Network error while processing purchase.');
    } finally {
      setIsPurchasing(false);
    }
  };

  return (
    <div className="loofy-cards" data-testid="account-buy-cards-page">
      <style>{`
        .loofy-cards {
          --gc-ink: #f0f1ee;
          --gc-muted: #9a9f9c;
          --gc-dim: #757c78;
          --gc-line: #282c2e;
          --gc-panel: #131517;
          --gc-panel-hi: #191c1e;
          --gc-hover: #1e2225;
          --gc-accent: #83e2c2;
          width: 100%;
          color: var(--gc-ink);
        }
        .loofy-cards * { box-sizing: border-box; }
        .gc-heading { margin: 0 0 18px; }
        .gc-title {
          margin: 0;
          color: var(--gc-ink);
          font-family: 'Manrope', sans-serif;
          font-size: 28px;
          font-weight: 750;
          letter-spacing: -.045em;
          line-height: 1.2;
        }
        .gc-subtitle {
          margin: 5px 0 0;
          color: var(--gc-muted);
          font-size: 14px;
          line-height: 1.45;
        }
        .gc-controls-row {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 10px;
          margin-bottom: 12px;
        }
        .gc-search-wrap {
          position: relative;
          flex: 1 1 320px;
          min-width: 220px;
        }
        .gc-search-icon {
          position: absolute;
          left: 12px;
          top: 50%;
          transform: translateY(-50%);
          color: var(--gc-dim);
          pointer-events: none;
        }
        .gc-search-input {
          width: 100%;
          height: 38px;
          border: 1px solid var(--gc-line);
          border-radius: 8px;
          background: var(--gc-panel);
          padding: 0 12px 0 36px;
          color: var(--gc-ink);
          font: inherit;
          font-size: 13px;
          outline: none;
          transition: border-color .15s ease;
        }
        .gc-search-input::placeholder { color: var(--gc-dim); }
        .gc-search-input:focus { border-color: #464e52; }

        .gc-cat-group {
          display: flex;
          align-items: center;
          gap: 8px;
          position: relative;
        }
        .gc-cat-label {
          color: var(--gc-muted);
          font-size: 12px;
          font-weight: 600;
          white-space: nowrap;
        }
        .gc-dropdown-trigger {
          display: inline-flex;
          height: 38px;
          min-width: 168px;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          border: 1px solid var(--gc-line);
          border-radius: 8px;
          background: var(--gc-panel);
          padding: 0 12px;
          color: var(--gc-ink);
          font: inherit;
          font-size: 13px;
          font-weight: 500;
          cursor: pointer;
          transition: border-color .15s ease, background-color .15s ease;
        }
        .gc-dropdown-trigger:hover {
          border-color: #444b4f;
          background: var(--gc-panel-hi);
        }
        .gc-dropdown-menu {
          position: absolute;
          top: calc(100% + 6px);
          right: 0;
          z-index: 30;
          min-width: 240px;
          max-height: 320px;
          overflow-y: auto;
          border: 1px solid var(--gc-line);
          border-radius: 10px;
          background: #141719;
          padding: 6px;
          box-shadow: 0 16px 36px rgba(0, 0, 0, .48);
        }
        .gc-dropdown-menu.is-left {
          left: 0;
          right: auto;
          min-width: 200px;
        }
        .gc-dropdown-item {
          display: flex;
          width: 100%;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          border: 0;
          border-radius: 6px;
          background: transparent;
          padding: 8px 10px;
          color: var(--gc-ink);
          font: inherit;
          font-size: 12px;
          font-weight: 500;
          text-align: left;
          cursor: pointer;
        }
        .gc-dropdown-item:hover { background: var(--gc-hover); }
        .gc-dropdown-item.is-selected { background: var(--gc-panel-hi); font-weight: 650; }
        .gc-dropdown-item-left {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          min-width: 0;
        }
        .gc-check-slot {
          display: inline-flex;
          width: 14px;
          height: 14px;
          align-items: center;
          justify-content: center;
          color: var(--gc-accent);
        }
        .gc-filter-btn {
          display: inline-flex;
          height: 38px;
          align-items: center;
          gap: 7px;
          border: 1px solid var(--gc-line);
          border-radius: 8px;
          background: var(--gc-panel);
          padding: 0 13px;
          color: var(--gc-ink);
          font: inherit;
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
          transition: border-color .15s ease, background-color .15s ease;
        }
        .gc-filter-btn:hover,
        .gc-filter-btn.is-active {
          border-color: #464e52;
          background: var(--gc-panel-hi);
        }
        .gc-filter-badge {
          display: inline-flex;
          min-width: 18px;
          height: 18px;
          align-items: center;
          justify-content: center;
          border-radius: 999px;
          background: #f0f1ef;
          padding: 0 5px;
          color: #161819;
          font-size: 11px;
          font-weight: 700;
        }

        .gc-drawer-backdrop {
          position: fixed;
          inset: 0;
          z-index: 60;
          display: flex;
          justify-content: flex-end;
          background: rgba(5, 7, 8, .62);
          backdrop-filter: blur(2px);
        }
        .gc-drawer {
          width: min(410px, 100vw);
          height: 100%;
          display: flex;
          flex-direction: column;
          border-left: 1px solid var(--gc-line);
          background: #0c0d0e;
          color: var(--gc-ink);
          box-shadow: -18px 0 48px rgba(0, 0, 0, .55);
          animation: gc-drawer-in .18s cubic-bezier(.16, 1, .3, 1);
        }
        @keyframes gc-drawer-in {
          from { transform: translateX(28px); opacity: .7; }
          to { transform: translateX(0); opacity: 1; }
        }
        .gc-drawer-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 16px 20px;
          border-bottom: 1px solid var(--gc-line);
          flex-shrink: 0;
        }
        .gc-drawer-title {
          margin: 0;
          font-family: 'Manrope', sans-serif;
          font-size: 18px;
          font-weight: 750;
          letter-spacing: -.03em;
          color: var(--gc-ink);
        }
        .gc-drawer-head-right {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .gc-drawer-reset {
          border: 0;
          background: transparent;
          padding: 4px 8px;
          color: var(--gc-muted);
          font: inherit;
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
          border-radius: 6px;
        }
        .gc-drawer-reset:hover {
          color: var(--gc-ink);
          background: var(--gc-panel-hi);
        }
        .gc-drawer-close {
          display: grid;
          width: 30px;
          height: 30px;
          place-items: center;
          border: 0;
          border-radius: 7px;
          background: transparent;
          color: var(--gc-muted);
          cursor: pointer;
        }
        .gc-drawer-close:hover {
          background: var(--gc-panel-hi);
          color: var(--gc-ink);
        }
        .gc-drawer-body {
          flex: 1 1 auto;
          overflow-y: auto;
          padding: 18px 20px 24px;
        }
        .gc-drawer-section {
          display: flex;
          flex-direction: column;
          gap: 14px;
        }
        .gc-drawer-section + .gc-drawer-section {
          margin-top: 22px;
          padding-top: 20px;
          border-top: 1px solid var(--gc-line);
        }
        .gc-drawer-section-title {
          margin: 0 0 2px;
          color: var(--gc-ink);
          font-size: 13px;
          font-weight: 700;
          letter-spacing: -.01em;
        }
        .gc-drawer-grid-2 {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 14px 12px;
        }
        .gc-filter-field label {
          display: block;
          margin-bottom: 6px;
          color: var(--gc-ink);
          font-size: 12px;
          font-weight: 650;
        }
        .gc-filter-select,
        .gc-filter-input {
          width: 100%;
          height: 40px;
          border: 1px solid var(--gc-line);
          border-radius: 8px;
          background: #141618;
          padding: 0 12px;
          color: var(--gc-ink);
          font: inherit;
          font-size: 13px;
          outline: none;
          transition: border-color .15s ease;
        }
        .gc-filter-select:focus,
        .gc-filter-input:focus {
          border-color: #4c555a;
        }
        .gc-filter-input::placeholder {
          color: var(--gc-dim);
        }
        .gc-drawer-footer {
          padding: 14px 20px;
          border-top: 1px solid var(--gc-line);
          background: #0c0d0e;
          flex-shrink: 0;
        }
        .gc-drawer-apply {
          width: 100%;
          height: 42px;
          border: 1px solid #e6e7e5;
          border-radius: 8px;
          background: #e9ebe8;
          color: #141617;
          font: inherit;
          font-size: 13px;
          font-weight: 700;
          cursor: pointer;
          transition: background-color .15s ease;
        }
        .gc-drawer-apply:hover {
          background: #ffffff;
        }

        .gc-action-bar {
          display: flex;
          flex-wrap: wrap;
          align-items: flex-end;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 14px;
        }
        .gc-action-left {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          gap: 12px;
        }
        .gc-buy-selected-btn {
          display: inline-flex;
          height: 36px;
          align-items: center;
          gap: 8px;
          border: 1px solid #e6e7e5;
          border-radius: 8px;
          background: #f0f1ef;
          padding: 0 14px;
          color: #161819;
          font: inherit;
          font-size: 13px;
          font-weight: 700;
          cursor: pointer;
          transition: background-color .15s ease;
        }
        .gc-buy-selected-btn:hover:not(:disabled) { background: #ffffff; }
        .gc-buy-selected-btn:disabled {
          border-color: var(--gc-line);
          background: #5b6062;
          color: #1c1f21;
          cursor: not-allowed;
          opacity: .75;
        }
        .gc-col-vis-wrap {
          position: relative;
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        .gc-col-vis-label {
          color: var(--gc-muted);
          font-size: 12px;
          font-weight: 600;
        }
        .gc-col-btn {
          display: inline-flex;
          height: 34px;
          align-items: center;
          gap: 10px;
          border: 1px solid var(--gc-line);
          border-radius: 7px;
          background: var(--gc-panel);
          padding: 0 12px;
          color: var(--gc-ink);
          font: inherit;
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
        }
        .gc-col-btn:hover {
          border-color: #444b4f;
          background: var(--gc-panel-hi);
        }
        .gc-meta-right {
          display: flex;
          align-items: center;
          gap: 10px;
          color: var(--gc-muted);
          font-size: 12px;
        }
        .gc-refresh-btn {
          display: inline-flex;
          height: 32px;
          align-items: center;
          gap: 6px;
          border: 1px solid var(--gc-line);
          border-radius: 7px;
          background: var(--gc-panel);
          padding: 0 10px;
          color: var(--gc-ink);
          font: inherit;
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
        }
        .gc-refresh-btn:hover:not(:disabled) { background: var(--gc-panel-hi); }
        .gc-spin { animation: gc-spin .9s linear infinite; }
        @keyframes gc-spin { to { transform: rotate(360deg); } }

        .gc-table-card {
          border: 1px solid var(--gc-line);
          border-radius: 12px;
          background: var(--gc-panel);
          overflow: hidden;
        }
        .gc-table-scroll {
          width: 100%;
          overflow-x: auto;
        }
        .gc-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 13px;
          white-space: nowrap;
        }
        .gc-table thead th {
          border-bottom: 1px solid var(--gc-line);
          background: #16191b;
          padding: 11px 14px;
          color: var(--gc-muted);
          font-size: 12px;
          font-weight: 650;
          text-align: left;
        }
        .gc-table tbody tr {
          border-bottom: 1px solid rgba(255, 255, 255, .045);
          transition: background-color .12s ease;
        }
        .gc-table tbody tr:last-child { border-bottom: 0; }
        .gc-table tbody tr:hover { background: var(--gc-hover); }
        .gc-table tbody tr.is-checked { background: rgba(131, 226, 194, .06); }
        .gc-table tbody td {
          padding: 11px 14px;
          color: var(--gc-ink);
          vertical-align: middle;
        }
        .gc-checkbox {
          width: 15px;
          height: 15px;
          accent-color: #83e2c2;
          cursor: pointer;
        }
        .gc-product-name {
          font-weight: 650;
          color: var(--gc-ink);
        }
        .gc-card-number {
          font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 12px;
          font-weight: 600;
          font-variant-numeric: tabular-nums;
          letter-spacing: .03em;
          color: var(--gc-ink);
        }
        .gc-bin {
          display: inline-flex;
          align-items: center;
          border: 1px solid var(--gc-line);
          border-radius: 6px;
          background: var(--gc-panel-hi);
          padding: 2px 8px;
          font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 12px;
          font-weight: 650;
          font-variant-numeric: tabular-nums;
          color: var(--gc-accent);
        }
        .gc-sku {
          font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 12px;
          color: #7cc4fa;
        }
        .gc-brand-pill {
          display: inline-flex;
          align-items: center;
          border: 1px solid var(--gc-line);
          border-radius: 999px;
          background: var(--gc-panel-hi);
          padding: 2px 9px;
          font-size: 11px;
          font-weight: 700;
          letter-spacing: .04em;
        }
        .gc-brand-pill.is-visa {
          border-color: rgba(124, 196, 250, .35);
          color: #93c5fd;
        }
        .gc-brand-pill.is-mc {
          border-color: rgba(251, 191, 36, .35);
          color: #fcd34d;
        }
        .gc-tag-pill {
          display: inline-flex;
          align-items: center;
          border: 1px solid var(--gc-line);
          border-radius: 6px;
          background: var(--gc-panel-hi);
          padding: 2px 8px;
          color: var(--gc-muted);
          font-size: 11px;
          font-weight: 600;
        }
        .gc-num {
          font-variant-numeric: tabular-nums;
        }
        .gc-price {
          font-weight: 750;
          font-variant-numeric: tabular-nums;
          color: var(--gc-ink);
        }
        .gc-row-actions {
          display: inline-flex;
          align-items: center;
          gap: 6px;
        }
        .gc-info-btn {
          display: inline-flex;
          height: 30px;
          align-items: center;
          gap: 5px;
          border: 1px solid var(--gc-line);
          border-radius: 6px;
          background: var(--gc-panel-hi);
          padding: 0 9px;
          color: var(--gc-ink);
          font: inherit;
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
        }
        .gc-info-btn:hover { border-color: #464e52; background: #23282b; }
        .gc-buy-btn {
          display: inline-flex;
          height: 30px;
          align-items: center;
          gap: 5px;
          border: 1px solid #e6e7e5;
          border-radius: 6px;
          background: #f0f1ef;
          padding: 0 11px;
          color: #161819;
          font: inherit;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
        }
        .gc-buy-btn:hover:not(:disabled) { background: #ffffff; }
        .gc-buy-btn:disabled { opacity: .5; cursor: not-allowed; }

        .gc-empty-state {
          padding: 42px 20px;
          text-align: center;
          color: var(--gc-muted);
          font-size: 13px;
        }
        .gc-error-bar {
          display: flex;
          align-items: center;
          gap: 8px;
          margin-bottom: 14px;
          border: 1px solid rgba(248, 113, 113, .35);
          border-radius: 8px;
          background: rgba(127, 29, 29, .22);
          padding: 10px 14px;
          color: #fca5a5;
          font-size: 13px;
        }

        .gc-modal-backdrop {
          position: fixed;
          inset: 0;
          z-index: 60;
          display: grid;
          place-items: center;
          background: rgba(5, 7, 8, .72);
          backdrop-filter: blur(4px);
          padding: 18px;
        }
        .gc-modal {
          width: 100%;
          max-width: 480px;
          border: 1px solid var(--gc-line);
          border-radius: 14px;
          background: #141719;
          color: var(--gc-ink);
          padding: 20px;
          box-shadow: 0 24px 60px rgba(0, 0, 0, .55);
        }
        .gc-modal-head {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 14px;
        }
        .gc-modal-title {
          margin: 0;
          font-family: 'Manrope', sans-serif;
          font-size: 18px;
          font-weight: 750;
          letter-spacing: -.03em;
        }
        .gc-modal-close {
          display: grid;
          width: 30px;
          height: 30px;
          place-items: center;
          border: 1px solid var(--gc-line);
          border-radius: 7px;
          background: var(--gc-panel-hi);
          color: var(--gc-muted);
          cursor: pointer;
        }
        .gc-modal-close:hover { color: var(--gc-ink); }
        .gc-modal-desc {
          margin: 0 0 14px;
          color: var(--gc-muted);
          font-size: 13px;
          line-height: 1.5;
        }
        .gc-detail-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 8px;
          margin-bottom: 16px;
        }
        .gc-detail-item {
          border: 1px solid var(--gc-line);
          border-radius: 8px;
          background: var(--gc-panel-hi);
          padding: 9px 11px;
        }
        .gc-detail-item small {
          display: block;
          color: var(--gc-dim);
          font-size: 10px;
          font-weight: 650;
          text-transform: uppercase;
          letter-spacing: .05em;
        }
        .gc-detail-item strong {
          display: block;
          margin-top: 3px;
          color: var(--gc-ink);
          font-size: 13px;
        }
        .gc-order-list {
          display: grid;
          gap: 8px;
          max-height: 220px;
          overflow-y: auto;
          margin-bottom: 14px;
        }
        .gc-order-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          border: 1px solid var(--gc-line);
          border-radius: 8px;
          background: var(--gc-panel-hi);
          padding: 10px 12px;
          font-size: 13px;
        }
        .gc-summary-box {
          border: 1px solid var(--gc-line);
          border-radius: 9px;
          background: var(--gc-panel-hi);
          padding: 12px 14px;
          margin-bottom: 14px;
          font-size: 13px;
        }
        .gc-summary-line {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
        }
        .gc-summary-line + .gc-summary-line { margin-top: 6px; }
        .gc-modal-actions {
          display: flex;
          justify-content: flex-end;
          gap: 8px;
        }
        .gc-success-box {
          display: flex;
          align-items: flex-start;
          gap: 10px;
          margin-bottom: 14px;
          border: 1px solid rgba(134, 239, 172, .35);
          border-radius: 9px;
          background: rgba(20, 83, 45, .24);
          padding: 12px;
          color: #86efac;
          font-size: 13px;
        }

        .account-light .loofy-cards {
          --gc-ink: #1e2421;
          --gc-muted: #4c5751;
          --gc-dim: #66706a;
          --gc-line: #d6dcd8;
          --gc-panel: #fbfcfa;
          --gc-panel-hi: #f1f4f2;
          --gc-hover: #edf2ef;
          --gc-accent: #1d7a5f;
        }
        .account-light .gc-table thead th { background: #f2f5f3; }
        .account-light .gc-table tbody tr { border-bottom-color: #e4e9e6; }
        .account-light .gc-dropdown-menu,
        .account-light .gc-modal {
          background: #ffffff;
          box-shadow: 0 16px 36px rgba(15, 23, 20, .14);
        }
        .account-light .gc-drawer,
        .account-light .gc-drawer-footer {
          background: #ffffff;
        }
        .account-light .gc-filter-select,
        .account-light .gc-filter-input {
          background: #f5f7f6;
        }
        .account-light .gc-drawer-apply {
          border-color: #1f2522;
          background: #1f2522;
          color: #ffffff;
        }
        .account-light .gc-drawer-apply:hover {
          background: #313935;
        }
        .account-light .gc-sku { color: #0369a1; }
        .account-light .gc-brand-pill.is-visa {
          border-color: #bfdbfe;
          background: #eff6ff;
          color: #1d4ed8;
        }
        .account-light .gc-brand-pill.is-mc {
          border-color: #fde68a;
          background: #fffbeb;
          color: #b45309;
        }
        .account-light .gc-buy-selected-btn,
        .account-light .gc-buy-btn {
          border-color: #1f2522;
          background: #1f2522;
          color: #ffffff;
        }
        .account-light .gc-buy-selected-btn:hover:not(:disabled),
        .account-light .gc-buy-btn:hover:not(:disabled) {
          background: #313935;
        }
        .account-light .gc-buy-selected-btn:disabled {
          border-color: #cfd6d2;
          background: #dce2de;
          color: #6b7570;
        }
        .account-light .gc-info-btn:hover { background: #e4ebe6; }
        .account-light .gc-filter-badge {
          background: #1f2522;
          color: #ffffff;
        }

        @media (max-width: 560px) {
          .gc-title { font-size: 25px; }
          .gc-drawer-grid-2 { grid-template-columns: 1fr; }
          .gc-detail-grid { grid-template-columns: 1fr; }
        }
      `}</style>

      <header className="gc-heading">
        <h1 className="gc-title" data-testid="text-buy-cards-title">Buy Cards</h1>
        <p className="gc-subtitle">
          Purchase cards from available inventory
        </p>
      </header>

      <div className="gc-controls-row">
        <div className="gc-search-wrap">
          <Search size={15} className="gc-search-icon" aria-hidden="true" />
          <input
            type="text"
            className="gc-search-input"
            placeholder="Search card number, BIN, issuer, city, state, ZIP..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            data-testid="input-search-cards"
          />
        </div>

        <div className="gc-cat-group" ref={baseMenuRef}>
          <span className="gc-cat-label">Filter by Base:</span>
          <button
            type="button"
            className="gc-dropdown-trigger"
            aria-expanded={isBaseMenuOpen}
            onClick={() => setIsBaseMenuOpen((open) => !open)}
            data-testid="button-filter-base"
          >
            <span>{selectedBase === 'ALL' ? 'All Bases' : selectedBase}</span>
            <ChevronDown size={14} aria-hidden="true" />
          </button>
          {isBaseMenuOpen && (
            <div className="gc-dropdown-menu" role="listbox" data-testid="menu-filter-base">
              <button
                type="button"
                className={`gc-dropdown-item${selectedBase === 'ALL' ? ' is-selected' : ''}`}
                onClick={() => {
                  setSelectedBase('ALL');
                  setIsBaseMenuOpen(false);
                }}
              >
                <span>All Bases ({cards.length} cards)</span>
                {selectedBase === 'ALL' && <Check size={14} aria-hidden="true" />}
              </button>
              {bases.map((baseItem) => (
                <button
                  type="button"
                  key={baseItem.name}
                  className={`gc-dropdown-item${selectedBase === baseItem.name ? ' is-selected' : ''}`}
                  onClick={() => {
                    setSelectedBase(baseItem.name);
                    setIsBaseMenuOpen(false);
                  }}
                >
                  <span>
                    {baseItem.name} ({baseItem.count} cards)
                  </span>
                  {selectedBase === baseItem.name && <Check size={14} aria-hidden="true" />}
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          className={`gc-filter-btn${isFiltersOpen || activeFilterCount > 0 ? ' is-active' : ''}`}
          aria-expanded={isFiltersOpen}
          onClick={() => setIsFiltersOpen((open) => !open)}
          data-testid="button-toggle-filters"
        >
          <Filter size={14} aria-hidden="true" />
          <span>Filters</span>
          {activeFilterCount > 0 && <span className="gc-filter-badge">{activeFilterCount}</span>}
        </button>
      </div>

      {isFiltersOpen && (
        <div
          className="gc-drawer-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gc-filters-drawer-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsFiltersOpen(false);
          }}
        >
          <aside className="gc-drawer" data-testid="panel-card-filters">
            <div className="gc-drawer-head">
              <h2 className="gc-drawer-title" id="gc-filters-drawer-title">
                Filters
              </h2>
              <div className="gc-drawer-head-right">
                {activeFilterCount > 0 && (
                  <button
                    type="button"
                    className="gc-drawer-reset"
                    onClick={resetAllFilters}
                    data-testid="button-reset-filters"
                  >
                    Reset
                  </button>
                )}
                <button
                  type="button"
                  className="gc-drawer-close"
                  aria-label="Close filters"
                  onClick={() => setIsFiltersOpen(false)}
                  data-testid="button-close-filters"
                >
                  <X size={16} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="gc-drawer-body">
              <div className="gc-drawer-section">
                <h3 className="gc-drawer-section-title">Location &amp; identifiers</h3>

                <div className="gc-filter-field">
                  <label htmlFor="gc-region-filter">Country</label>
                  <select
                    id="gc-region-filter"
                    className="gc-filter-select"
                    value={regionFilter}
                    onChange={(e) => setRegionFilter(e.target.value)}
                    data-testid="select-country-filter"
                  >
                    <option value="ALL">All countries</option>
                    {regions.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="gc-filter-field">
                  <label htmlFor="gc-state-filter">State</label>
                  <select
                    id="gc-state-filter"
                    className="gc-filter-select"
                    value={stateFilter}
                    onChange={(e) => setStateFilter(e.target.value)}
                    data-testid="select-state-filter"
                  >
                    <option value="ALL">All states</option>
                    {states.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="gc-filter-field">
                  <label htmlFor="gc-zip-filter">ZIP</label>
                  <input
                    id="gc-zip-filter"
                    type="text"
                    className="gc-filter-input"
                    placeholder="ZIP code"
                    value={zipFilter}
                    onChange={(e) => setZipFilter(e.target.value)}
                    data-testid="input-zip-filter"
                  />
                </div>

                <div className="gc-filter-field">
                  <label htmlFor="gc-bin-filter">BIN</label>
                  <input
                    id="gc-bin-filter"
                    type="text"
                    className="gc-filter-input"
                    placeholder="BIN or comma-separated"
                    value={binFilter}
                    onChange={(e) => setBinFilter(e.target.value)}
                    data-testid="input-bin-filter"
                  />
                </div>
              </div>

              <div className="gc-drawer-section">
                <h3 className="gc-drawer-section-title">Card attributes</h3>

                <div className="gc-filter-field">
                  <label htmlFor="gc-brand-filter">Brand</label>
                  <select
                    id="gc-brand-filter"
                    className="gc-filter-select"
                    value={brandFilter}
                    onChange={(e) => setBrandFilter(e.target.value)}
                    data-testid="select-brand-filter"
                  >
                    <option value="ALL">All brands</option>
                    <option value="VISA">VISA</option>
                    <option value="MASTERCARD">MASTERCARD</option>
                  </select>
                </div>

                <div className="gc-filter-field">
                  <label htmlFor="gc-issuer-filter">Bank</label>
                  <select
                    id="gc-issuer-filter"
                    className="gc-filter-select"
                    value={issuerFilter}
                    onChange={(e) => setIssuerFilter(e.target.value)}
                    data-testid="select-bank-filter"
                  >
                    <option value="ALL">All banks</option>
                    {issuers.map((bank) => (
                      <option key={bank} value={bank}>
                        {bank}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="gc-filter-field">
                  <label htmlFor="gc-refundable-filter">Refundable</label>
                  <select
                    id="gc-refundable-filter"
                    className="gc-filter-select"
                    value={refundableFilter}
                    onChange={(e) => setRefundableFilter(e.target.value)}
                    data-testid="select-refundable-filter"
                  >
                    <option value="ALL">All</option>
                    <option value="YES">Yes</option>
                    <option value="NO">No</option>
                  </select>
                </div>
              </div>

              <div className="gc-drawer-section">
                <h3 className="gc-drawer-section-title">Catalog details</h3>

                <div className="gc-drawer-grid-2">
                  <div className="gc-filter-field">
                    <label htmlFor="gc-type-filter">Card type</label>
                    <select
                      id="gc-type-filter"
                      className="gc-filter-select"
                      value={typeFilter}
                      onChange={(e) => setTypeFilter(e.target.value)}
                    >
                      <option value="ALL">All</option>
                      <option value="PREPAID EGIFT">Prepaid eGift</option>
                      <option value="PREPAID PHYSICAL">Prepaid Physical</option>
                    </select>
                  </div>

                  <div className="gc-filter-field">
                    <label htmlFor="gc-denom-filter">Denomination</label>
                    <select
                      id="gc-denom-filter"
                      className="gc-filter-select"
                      value={denominationFilter}
                      onChange={(e) => setDenominationFilter(e.target.value)}
                    >
                      <option value="ALL">All</option>
                      {denominations.map((d) => (
                        <option key={d} value={String(d)}>
                          ${d.toFixed(0)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="gc-filter-field">
                    <label htmlFor="gc-delivery-filter">Delivery</label>
                    <select
                      id="gc-delivery-filter"
                      className="gc-filter-select"
                      value={deliveryFilter}
                      onChange={(e) => setDeliveryFilter(e.target.value)}
                    >
                      <option value="ALL">All</option>
                      {deliveries.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="gc-filter-field">
                    <label htmlFor="gc-currency-filter">Currency</label>
                    <select
                      id="gc-currency-filter"
                      className="gc-filter-select"
                      value={currencyFilter}
                      onChange={(e) => setCurrencyFilter(e.target.value)}
                    >
                      <option value="ALL">All</option>
                      {currencies.map((cur) => (
                        <option key={cur} value={cur}>
                          {cur}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </div>

            <div className="gc-drawer-footer">
              <button
                type="button"
                className="gc-drawer-apply"
                onClick={() => setIsFiltersOpen(false)}
                data-testid="button-apply-filters"
              >
                Show {filteredCards.length} {filteredCards.length === 1 ? 'result' : 'results'}
              </button>
            </div>
          </aside>
        </div>
      )}

      <div className="gc-action-bar">
        <div className="gc-action-left">
          <button
            type="button"
            className="gc-buy-selected-btn"
            disabled={selectedCardObjects.length === 0}
            onClick={() => openCheckout(selectedCardObjects)}
            data-testid="button-buy-selected"
          >
            <ShoppingCart size={14} aria-hidden="true" />
            <span>Buy Selected ({selectedCardObjects.length})</span>
          </button>

          <div className="gc-col-vis-wrap" ref={columnsMenuRef}>
            <span className="gc-col-vis-label">Column Visibility</span>
            <button
              type="button"
              className="gc-col-btn"
              aria-expanded={isColumnsMenuOpen}
              onClick={() => setIsColumnsMenuOpen((open) => !open)}
              data-testid="button-column-visibility"
            >
              <span>Columns</span>
              <ChevronDown size={13} aria-hidden="true" />
            </button>
            {isColumnsMenuOpen && (
              <div className="gc-dropdown-menu is-left" role="menu" data-testid="menu-column-visibility">
                {ALL_COLUMNS.map((col) => (
                  <button
                    type="button"
                    key={col.key}
                    role="menuitemcheckbox"
                    aria-checked={visibleColumns[col.key]}
                    className="gc-dropdown-item"
                    onClick={() => toggleColumn(col.key)}
                  >
                    <span className="gc-dropdown-item-left">
                      <span className="gc-check-slot">
                        {visibleColumns[col.key] && <Check size={13} aria-hidden="true" />}
                      </span>
                      <span>{col.label}</span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="gc-meta-right">
          <span data-testid="text-cards-count">
            Showing {filteredCards.length} of {cards.length} gift cards
          </span>
          <button
            type="button"
            className="gc-refresh-btn"
            disabled={isLoading}
            onClick={() => void loadCards()}
            data-testid="button-refresh-cards"
          >
            <RefreshCw size={13} className={isLoading ? 'gc-spin' : undefined} aria-hidden="true" />
            Refresh
          </button>
        </div>
      </div>

      {loadError && (
        <div className="gc-error-bar" role="alert">
          <AlertCircle size={15} aria-hidden="true" />
          <span>{loadError}</span>
        </div>
      )}

      <section className="gc-table-card" aria-label="Vanilla prepaid gift cards catalog">
        <div className="gc-table-scroll">
          <table className="gc-table" data-testid="table-buy-cards">
            <thead>
              <tr>
                <th style={{ width: 42 }}>
                  <input
                    type="checkbox"
                    className="gc-checkbox"
                    aria-label="Select all gift cards"
                    checked={allFilteredSelected}
                    onChange={toggleSelectAll}
                  />
                </th>
                {visibleColumns.cardNumber && <th>Card Number</th>}
                {visibleColumns.bin && <th>BIN</th>}
                {visibleColumns.issuer && <th>Issuer</th>}
                {visibleColumns.brand && <th>Brand</th>}
                {visibleColumns.cardType && <th>Type</th>}
                {visibleColumns.city && <th>City</th>}
                {visibleColumns.state && <th>State</th>}
                {visibleColumns.zip && <th>ZIP</th>}
                {visibleColumns.region && <th>Region</th>}
                {visibleColumns.price && <th>Price</th>}
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={visibleColumnCount} className="gc-empty-state">
                    <Loader2 size={16} className="gc-spin" style={{ display: 'inline', marginRight: 8 }} />
                    Loading Vanilla prepaid gift cards...
                  </td>
                </tr>
              ) : filteredCards.length === 0 ? (
                <tr>
                  <td colSpan={visibleColumnCount} className="gc-empty-state">
                    No Vanilla prepaid gift cards match your current search or filters.
                  </td>
                </tr>
              ) : (
                filteredCards.map((card) => {
                  const checked = selectedIds.has(card.id);
                  return (
                    <tr key={card.id} className={checked ? 'is-checked' : undefined} data-testid={`row-card-${card.sku}`}>
                      <td>
                        <input
                          type="checkbox"
                          className="gc-checkbox"
                          aria-label={`Select ${card.name}`}
                          checked={checked}
                          disabled={card.stock <= 0}
                          onChange={() => toggleRow(card.id)}
                        />
                      </td>
                      {visibleColumns.cardNumber && (
                        <td className="gc-card-number" data-testid={`text-card-number-${card.sku}`}>
                          {card.cardNumber}
                        </td>
                      )}
                      {visibleColumns.bin && (
                        <td data-testid={`text-card-bin-${card.sku}`}>
                          <span className="gc-bin">{card.bin}</span>
                        </td>
                      )}
                      {visibleColumns.issuer && (
                        <td className="gc-product-name" data-testid={`text-card-issuer-${card.sku}`}>
                          {card.issuer}
                        </td>
                      )}
                      {visibleColumns.brand && (
                        <td>
                          <span
                            className={`gc-brand-pill ${card.brand === 'VISA' ? 'is-visa' : 'is-mc'}`}
                          >
                            {card.brand}
                          </span>
                        </td>
                      )}
                      {visibleColumns.cardType && <td>{card.cardType}</td>}
                      {visibleColumns.city && (
                        <td data-testid={`text-card-city-${card.sku}`}>{card.city}</td>
                      )}
                      {visibleColumns.state && (
                        <td data-testid={`text-card-state-${card.sku}`}>
                          <span className="gc-tag-pill">{card.state}</span>
                        </td>
                      )}
                      {visibleColumns.zip && (
                        <td className="gc-card-number" data-testid={`text-card-zip-${card.sku}`}>
                          {card.zip}
                        </td>
                      )}
                      {visibleColumns.region && <td>{card.region}</td>}
                      {visibleColumns.price && (
                        <td className="gc-price">{formatUsd(card.priceUsd)}</td>
                      )}
                      <td>
                        <div className="gc-row-actions">
                          <button
                            type="button"
                            className="gc-info-btn"
                            onClick={() => setInfoCard(card)}
                            data-testid={`button-info-${card.sku}`}
                          >
                            <Info size={13} aria-hidden="true" />
                            <span>Info</span>
                          </button>
                          <button
                            type="button"
                            className="gc-buy-btn"
                            disabled={card.stock <= 0}
                            onClick={() => openCheckout([card])}
                            data-testid={`button-buy-${card.sku}`}
                          >
                            <CreditCard size={13} aria-hidden="true" />
                            <span>Buy</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {infoCard && (
        <div
          className="gc-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gc-info-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setInfoCard(null);
          }}
        >
          <div className="gc-modal" data-testid="modal-card-info">
            <div className="gc-modal-head">
              <div>
                <h2 className="gc-modal-title" id="gc-info-modal-title">
                  {infoCard.name}
                </h2>
                <span className="gc-sku">{infoCard.sku}</span>
              </div>
              <button
                type="button"
                className="gc-modal-close"
                aria-label="Close details"
                onClick={() => setInfoCard(null)}
              >
                <X size={15} />
              </button>
            </div>
            <p className="gc-modal-desc">{infoCard.description}</p>
            <div className="gc-detail-grid">
              <div className="gc-detail-item">
                <small>Card Number</small>
                <strong className="gc-card-number">{infoCard.cardNumber}</strong>
              </div>
              <div className="gc-detail-item">
                <small>BIN</small>
                <strong className="gc-num">{infoCard.bin}</strong>
              </div>
              <div className="gc-detail-item">
                <small>Issuer</small>
                <strong>{infoCard.issuer}</strong>
              </div>
              <div className="gc-detail-item">
                <small>City</small>
                <strong>{infoCard.city}</strong>
              </div>
              <div className="gc-detail-item">
                <small>State</small>
                <strong>{infoCard.state}</strong>
              </div>
              <div className="gc-detail-item">
                <small>ZIP</small>
                <strong className="gc-card-number">{infoCard.zip}</strong>
              </div>
              <div className="gc-detail-item">
                <small>Network</small>
                <strong>{infoCard.brand}</strong>
              </div>
              <div className="gc-detail-item">
                <small>Card Type</small>
                <strong>{infoCard.cardType}</strong>
              </div>
              <div className="gc-detail-item">
                <small>Face Value</small>
                <strong>
                  {formatUsd(infoCard.denominationUsd)} {infoCard.currency}
                </strong>
              </div>
              <div className="gc-detail-item">
                <small>Activation Fee</small>
                <strong>{formatUsd(infoCard.activationFeeUsd)}</strong>
              </div>
              <div className="gc-detail-item">
                <small>Region / Delivery</small>
                <strong>
                  {infoCard.region} · {infoCard.delivery}
                </strong>
              </div>
              <div className="gc-detail-item">
                <small>Base</small>
                <strong>{infoCard.base}</strong>
              </div>
              <div className="gc-detail-item">
                <small>Total Price</small>
                <strong>{formatUsd(infoCard.priceUsd)}</strong>
              </div>
            </div>
            <div className="gc-modal-actions">
              <button type="button" className="gc-info-btn" onClick={() => setInfoCard(null)}>
                Close
              </button>
              <button
                type="button"
                className="gc-buy-btn"
                disabled={infoCard.stock <= 0}
                onClick={() => {
                  const target = infoCard;
                  setInfoCard(null);
                  openCheckout([target]);
                }}
              >
                <ShoppingCart size={13} aria-hidden="true" />
                <span>Purchase ({formatUsd(infoCard.priceUsd)})</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {checkoutCards && (
        <div
          className="gc-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gc-checkout-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isPurchasing) setCheckoutCards(null);
          }}
        >
          <div className="gc-modal" data-testid="modal-card-checkout">
            <div className="gc-modal-head">
              <h2 className="gc-modal-title" id="gc-checkout-modal-title">
                {completedOrders ? 'Order Confirmed' : 'Confirm Gift Card Purchase'}
              </h2>
              <button
                type="button"
                className="gc-modal-close"
                aria-label="Close checkout"
                disabled={isPurchasing}
                onClick={() => setCheckoutCards(null)}
              >
                <X size={15} />
              </button>
            </div>

            {completedOrders ? (
              <>
                <div className="gc-success-box">
                  <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 1 }} aria-hidden="true" />
                  <div>
                    <strong>Purchase complete.</strong> Your Vanilla prepaid gift card order has been recorded.
                  </div>
                </div>
                <div className="gc-order-list">
                  {completedOrders.map((order) => (
                    <div className="gc-order-row" key={order.id}>
                      <div>
                        <div style={{ fontWeight: 650 }}>{order.cardName}</div>
                        <div className="gc-sku">{order.orderCode}</div>
                      </div>
                      <strong className="gc-num">{formatUsd(order.totalPriceUsd)}</strong>
                    </div>
                  ))}
                </div>
                <div className="gc-modal-actions">
                  <button
                    type="button"
                    className="gc-buy-btn"
                    onClick={() => setCheckoutCards(null)}
                  >
                    Done
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="gc-order-list">
                  {checkoutCards.map((card) => (
                    <div className="gc-order-row" key={card.id}>
                      <div>
                        <div style={{ fontWeight: 650 }}>{card.name}</div>
                        <div style={{ fontSize: 11, color: 'var(--gc-muted)' }}>
                          {card.sku} · {card.delivery}
                        </div>
                      </div>
                      <strong className="gc-num">{formatUsd(card.priceUsd)}</strong>
                    </div>
                  ))}
                </div>

                <div className="gc-summary-box">
                  <div className="gc-summary-line">
                    <span style={{ color: 'var(--gc-muted)' }}>Order Total</span>
                    <strong className="gc-num">{formatUsd(checkoutTotalUsd)}</strong>
                  </div>
                  <div className="gc-summary-line">
                    <span style={{ color: 'var(--gc-muted)' }}>Available Balance</span>
                    <strong className="gc-num">
                      {balanceUsd !== null ? formatUsd(balanceUsd) : '—'}
                    </strong>
                  </div>
                </div>

                {!hasEnoughBalance && (
                  <div className="gc-error-bar" role="status">
                    <AlertCircle size={15} aria-hidden="true" />
                    <span>
                      Insufficient balance for this purchase. Deposit funds first to complete checkout.
                    </span>
                  </div>
                )}

                {purchaseError && (
                  <div className="gc-error-bar" role="alert">
                    <AlertCircle size={15} aria-hidden="true" />
                    <span>{purchaseError}</span>
                  </div>
                )}

                <div className="gc-modal-actions">
                  <button
                    type="button"
                    className="gc-info-btn"
                    disabled={isPurchasing}
                    onClick={() => setCheckoutCards(null)}
                  >
                    Cancel
                  </button>
                  {!hasEnoughBalance ? (
                    <Link
                      href="/account/deposit"
                      className="gc-buy-btn"
                      style={{ textDecoration: 'none' }}
                      onClick={() => setCheckoutCards(null)}
                    >
                      <Wallet size={13} aria-hidden="true" />
                      <span>Deposit Funds</span>
                    </Link>
                  ) : (
                    <button
                      type="button"
                      className="gc-buy-btn"
                      disabled={isPurchasing}
                      onClick={() => void confirmPurchase()}
                      data-testid="button-confirm-purchase"
                    >
                      {isPurchasing ? (
                        <>
                          <Loader2 size={13} className="gc-spin" aria-hidden="true" />
                          <span>Processing...</span>
                        </>
                      ) : (
                        <>
                          <ShoppingCart size={13} aria-hidden="true" />
                          <span>Pay {formatUsd(checkoutTotalUsd)}</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
