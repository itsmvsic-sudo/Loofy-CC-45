import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { Router, type IRouter, type Request } from "express";
import { getAuth } from "@clerk/express";
import { and, desc, eq, inArray } from "drizzle-orm";
import {
  db,
  depositsTable,
  giftCardOrdersTable,
  manualDepositRequestsTable,
  redeemCodesTable,
  referralRewardsTable,
  siteSettingsTable,
  type Deposit,
  type ManualDepositRequest,
} from "@workspace/db";
import { creditReferralRewardIfEligible } from "./referrals";

const router: IRouter = Router();

const NOWPAYMENTS_BASE_URL = "https://api.nowpayments.io/v1";
const DEFAULT_MIN_DEPOSIT_USD = 15;
const MAX_DEPOSIT_USD = 100000;
const MANUAL_MAX_DEPOSIT_USD = 10000;
const CURRENCIES_CACHE_TTL_MS = 10 * 60 * 1000;
const NOTE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

async function getMinimumDepositUsd(): Promise<number> {
  const [setting] = await db
    .select({ value: siteSettingsTable.value })
    .from(siteSettingsTable)
    .where(eq(siteSettingsTable.key, "min_deposit_usd"))
    .limit(1);
  const configured = Number(setting?.value);
  return Number.isFinite(configured) && configured >= 0.01 && configured <= MANUAL_MAX_DEPOSIT_USD
    ? Math.round(configured * 100) / 100
    : DEFAULT_MIN_DEPOSIT_USD;
}

async function getManualRecipients() {
  const settings = await db
    .select({ key: siteSettingsTable.key, value: siteSettingsTable.value })
    .from(siteSettingsTable)
    .where(inArray(siteSettingsTable.key, ["cashapp", "chime", "applepay", "zelle"]));
  const settingsByKey = new Map(settings.map((row) => [row.key, row.value]));
  return {
    cashapp: settingsByKey.get("cashapp") ?? process.env.CASHAPP_RECIPIENT?.trim() ?? "Message support for the Cash App tag",
    chime: settingsByKey.get("chime") ?? process.env.CHIME_RECIPIENT?.trim() ?? "",
    applepay: settingsByKey.get("applepay") ?? process.env.APPLE_PAY_RECIPIENT?.trim() ?? "",
    zelle: settingsByKey.get("zelle") ?? process.env.ZELLE_RECIPIENT?.trim() ?? "",
  };
}

function manualMethodLabel(method: string): string {
  switch (method) {
    case "cashapp": return "Cash App";
    case "chime": return "Chime";
    case "applepay": return "Apple Pay";
    case "zelle": return "Zelle";
    default: return method;
  }
}

function generateDepositNote(): string {
  return Array.from({ length: 8 }, () => NOTE_ALPHABET[randomInt(NOTE_ALPHABET.length)]).join("");
}

function serializeManualRequest(row: ManualDepositRequest) {
  const effectiveStatus =
    row.status;
  return {
    id: row.id,
    method: row.method as "cashapp" | "chime" | "applepay" | "zelle",
    amountUsd: Number(row.amountUsd),
    note: row.note,
    recipient: row.recipient,
    status: effectiveStatus,
    expiresAt: row.expiresAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

type NowPaymentsFullCurrency = {
  id: number;
  code: string;
  name: string;
  enable: boolean;
  logo_url?: string | null;
  network?: string | null;
  ticker?: string | null;
  priority?: number | null;
  is_popular?: boolean | null;
  extra_id_exists?: boolean | null;
};

export type CoinNetworkOption = {
  payCurrency: string;
  networkCode: string;
  networkName: string;
  logoUrl: string;
  extraIdExists: boolean;
};

export type CoinGroup = {
  symbol: string;
  name: string;
  logoUrl: string;
  isPopular: boolean;
  priority: number;
  networks: CoinNetworkOption[];
};

const NETWORK_LABELS: Record<string, string> = {
  btc: "Bitcoin Network",
  eth: "Ethereum (ERC20)",
  trx: "Tron (TRC20)",
  bsc: "BNB Smart Chain (BEP20)",
  bnb: "BNB Beacon Chain",
  sol: "Solana Network",
  matic: "Polygon Network",
  arb: "Arbitrum One",
  arbitrum: "Arbitrum One",
  base: "Base Network",
  op: "Optimism",
  optimism: "Optimism",
  avax: "Avalanche C-Chain",
  avaxc: "Avalanche C-Chain",
  ltc: "Litecoin Network",
  doge: "Dogecoin Network",
  bch: "Bitcoin Cash Network",
  xrp: "Ripple (XRP) Network",
  xlm: "Stellar Network",
  ton: "TON Network",
  ada: "Cardano Network",
  dot: "Polkadot Network",
  xmr: "Monero Network",
  dash: "Dash Network",
  zec: "Zcash Network",
  near: "NEAR Protocol",
  sui: "Sui Network",
  apt: "Aptos Network",
  ftm: "Fantom Network",
  algo: "Algorand Network",
  atom: "Cosmos Network",
  celo: "Celo Network",
  kava: "Kava Network",
  linea: "Linea Network",
  zksync: "zkSync Era",
  opbnb: "opBNB Network",
  etc: "Ethereum Classic",
};

const POPULAR_ORDER = [
  "BTC",
  "ETH",
  "USDT",
  "USDC",
  "LTC",
  "SOL",
  "BNB",
  "DOGE",
  "TRX",
  "BCH",
  "XRP",
  "TON",
  "MATIC",
  "POL",
  "XMR",
  "DAI",
];

let cachedCurrencies: { expiresAt: number; coins: CoinGroup[] } | null = null;

function getApiKey(): string | null {
  return process.env.NOWPAYMENTS_API_KEY?.trim() || null;
}

function getIpnSecret(): string | null {
  return process.env.NOWPAYMENTS_IPN_SECRET?.trim() || null;
}

function formatNetworkName(network: string | null | undefined, coinName: string): string {
  const key = (network || "").trim().toLowerCase();
  if (key && NETWORK_LABELS[key]) return NETWORK_LABELS[key];
  if (key) return `${key.toUpperCase()} Network`;
  return `${coinName} Network`;
}

function cleanBaseCoinName(name: string): string {
  return name.replace(/\s*\([^)]*\)\s*$/g, "").trim() || name;
}

function resolveLogoUrl(logoUrl: string | null | undefined): string {
  if (!logoUrl) return "";
  if (logoUrl.startsWith("http://") || logoUrl.startsWith("https://")) return logoUrl;
  return `https://nowpayments.io${logoUrl.startsWith("/") ? "" : "/"}${logoUrl}`;
}

async function fetchCoinGroups(apiKey: string): Promise<CoinGroup[]> {
  if (cachedCurrencies && cachedCurrencies.expiresAt > Date.now()) {
    return cachedCurrencies.coins;
  }

  const headers = { "x-api-key": apiKey };
  const [merchantRes, fullRes] = await Promise.all([
    fetch(`${NOWPAYMENTS_BASE_URL}/merchant/coins`, { headers }),
    fetch(`${NOWPAYMENTS_BASE_URL}/full-currencies`, { headers }),
  ]);

  if (!fullRes.ok) {
    throw new Error(`NOWPayments currencies request failed (${fullRes.status})`);
  }

  const fullJson = (await fullRes.json()) as { currencies?: NowPaymentsFullCurrency[] };
  const allCurrencies = Array.isArray(fullJson.currencies) ? fullJson.currencies : [];

  let selectedSet: Set<string> | null = null;
  if (merchantRes.ok) {
    const merchantJson = (await merchantRes.json()) as { selectedCurrencies?: string[] };
    if (Array.isArray(merchantJson.selectedCurrencies) && merchantJson.selectedCurrencies.length > 0) {
      selectedSet = new Set(merchantJson.selectedCurrencies.map((c) => c.toUpperCase()));
    }
  }

  const enabled = allCurrencies.filter((c) => {
    if (!c.enable || !c.code) return false;
    if (selectedSet && !selectedSet.has(c.code.toUpperCase())) return false;
    return true;
  });

  const groups = new Map<string, CoinGroup>();
  for (const c of enabled) {
    const symbol = (c.ticker || c.code).trim().toUpperCase();
    const payCurrency = c.code.trim().toLowerCase();
    const baseName = cleanBaseCoinName(c.name || symbol);
    const networkCode = (c.network || c.code).trim().toLowerCase();
    const networkName = formatNetworkName(c.network, baseName);
    const logoUrl = resolveLogoUrl(c.logo_url);
    const popularIndex = POPULAR_ORDER.indexOf(symbol);

    const existing = groups.get(symbol);
    const netOption: CoinNetworkOption = {
      payCurrency,
      networkCode,
      networkName,
      logoUrl,
      extraIdExists: Boolean(c.extra_id_exists),
    };

    if (!existing) {
      groups.set(symbol, {
        symbol,
        name: baseName,
        logoUrl,
        isPopular: Boolean(c.is_popular) || popularIndex !== -1,
        priority: popularIndex !== -1 ? popularIndex : 1000 + (c.priority ?? 9999),
        networks: [netOption],
      });
    } else {
      if (!existing.networks.some((n) => n.payCurrency === payCurrency)) {
        existing.networks.push(netOption);
      }
      if (!existing.logoUrl && logoUrl) existing.logoUrl = logoUrl;
    }
  }

  const coins = [...groups.values()]
    .map((group) => ({
      ...group,
      networks: group.networks.sort((a, b) => a.networkName.localeCompare(b.networkName)),
    }))
    .sort((a, b) => {
      if (a.priority !== b.priority) return a.priority - b.priority;
      return a.name.localeCompare(b.name);
    });

  cachedCurrencies = {
    expiresAt: Date.now() + CURRENCIES_CACHE_TTL_MS,
    coins,
  };

  return coins;
}

function sortObjectRecursively(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortObjectRecursively);
  }
  if (value !== null && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    return Object.keys(obj)
      .sort()
      .reduce<Record<string, unknown>>((acc, key) => {
        acc[key] = sortObjectRecursively(obj[key]);
        return acc;
      }, {});
  }
  return value;
}

function verifyIpnSignature(body: unknown, signatureHeader: string | undefined, secret: string): boolean {
  if (!signatureHeader || typeof body !== "object" || body === null) return false;
  const sortedJson = JSON.stringify(sortObjectRecursively(body));
  const expected = createHmac("sha512", secret).update(sortedJson).digest("hex");
  const expectedBuf = Buffer.from(expected, "utf8");
  const receivedBuf = Buffer.from(signatureHeader.trim().toLowerCase(), "utf8");
  return expectedBuf.length === receivedBuf.length && timingSafeEqual(expectedBuf, receivedBuf);
}

function getCallbackUrl(req: Request): string | undefined {
  const host = req.get("x-forwarded-host") || req.get("host");
  if (!host || host.includes("localhost") || host.startsWith("127.0.0.1")) {
    const devDomain = process.env.REPLIT_DEV_DOMAIN;
    if (devDomain) return `https://${devDomain}/api/deposits/ipn`;
    return undefined;
  }
  const proto = req.get("x-forwarded-proto") || req.protocol || "https";
  return `${proto}://${host}/api/deposits/ipn`;
}

function serializeDeposit(row: Deposit) {
  return {
    id: row.id,
    paymentId: row.paymentId,
    orderId: row.orderId,
    priceAmount: Number(row.priceAmount),
    priceCurrency: row.priceCurrency.toUpperCase(),
    payAmount: row.payAmount,
    actuallyPaid: row.actuallyPaid,
    payCurrency: row.payCurrency,
    coinSymbol: row.coinSymbol,
    coinName: row.coinName,
    networkName: row.networkName,
    payAddress: row.payAddress,
    payinExtraId: row.payinExtraId,
    status: row.status,
    expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

router.get("/account/summary", async (req, res): Promise<void> => {
  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }

  try {
    const [cryptoRows, manualRows, redeemedRows, referralRewardRows, giftCardOrderRows] = await Promise.all([
      db.select().from(depositsTable).where(eq(depositsTable.userId, userId)),
      db.select().from(manualDepositRequestsTable).where(eq(manualDepositRequestsTable.userId, userId)),
      db.select().from(redeemCodesTable).where(eq(redeemCodesTable.redeemedBy, userId)),
      db.select().from(referralRewardsTable).where(eq(referralRewardsTable.referrerUserId, userId)),
      db
        .select()
        .from(giftCardOrdersTable)
        .where(
          and(
            eq(giftCardOrdersTable.userId, userId),
            eq(giftCardOrdersTable.status, "completed"),
          ),
        ),
    ]);

    const paidAmounts: number[] = [];
    let pendingCount = 0;
    let pendingAmountUsd = 0;

    for (const row of cryptoRows) {
      const amt = Number(row.priceAmount);
      if (row.status === "finished" || row.status === "confirmed") {
        paidAmounts.push(amt);
      } else if (["waiting", "confirming", "sending", "partially_paid"].includes(row.status)) {
        pendingCount += 1;
        pendingAmountUsd += amt;
      }
    }

    for (const row of manualRows) {
      const amt = Number(row.amountUsd);
      if (row.status === "completed") {
        paidAmounts.push(amt);
      } else if (row.status === "pending") {
        pendingCount += 1;
        pendingAmountUsd += amt;
      }
    }

    const paidAmountUsd = paidAmounts.reduce((sum, v) => sum + v, 0);
    const redeemedAmountUsd = redeemedRows.reduce((sum, r) => sum + Number(r.amountUsd), 0);
    const referralRewardsUsd = referralRewardRows.reduce((sum, r) => sum + Number(r.rewardAmountUsd), 0);
    const spentAmountUsd = giftCardOrderRows.reduce((sum, r) => sum + Number(r.totalPriceUsd), 0);
    const balanceUsd = Math.round(Math.max(0, paidAmountUsd + redeemedAmountUsd + referralRewardsUsd - spentAmountUsd) * 100) / 100;
    const paidCount = paidAmounts.length;
    const totalCount = cryptoRows.length + manualRows.length;
    const averagePaidUsd = paidCount > 0 ? Math.round((paidAmountUsd / paidCount) * 100) / 100 : 0;
    const largestPaidUsd = paidCount > 0 ? Math.max(...paidAmounts) : 0;

    res.set("Cache-Control", "no-store, max-age=0");
    res.json({
      balanceUsd,
      deposits: {
        totalCount,
        paidCount,
        paidAmountUsd: Math.round(paidAmountUsd * 100) / 100,
        pendingCount,
        pendingAmountUsd: Math.round(pendingAmountUsd * 100) / 100,
        averagePaidUsd,
        largestPaidUsd: Math.round(largestPaidUsd * 100) / 100,
      },
      redeemedAmountUsd: Math.round(redeemedAmountUsd * 100) / 100,
      referralRewardsUsd: Math.round(referralRewardsUsd * 100) / 100,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to load account summary");
    res.status(500).json({ error: "Failed to load account balance." });
  }
});

router.get("/deposits/currencies", async (req, res): Promise<void> => {
  const apiKey = getApiKey();
  if (!apiKey) {
    res.status(503).json({ error: "NOWPayments API key is not configured." });
    return;
  }

  const minimumDepositUsd = await getMinimumDepositUsd();
  try {
    const coins = await fetchCoinGroups(apiKey);
    res.json({ coins, minDepositUsd: minimumDepositUsd });
  } catch (err) {
    req.log.error({ err }, "Failed to fetch NOWPayments currencies");
    res.status(502).json({ error: "Unable to load cryptocurrencies from NOWPayments." });
  }
});

router.get("/deposits/min-amount", async (req, res): Promise<void> => {
  const apiKey = getApiKey();
  if (!apiKey) {
    res.status(503).json({ error: "NOWPayments API key is not configured." });
    return;
  }

  const currency = typeof req.query.currency === "string" ? req.query.currency.trim().toLowerCase() : "";
  if (!currency || !/^[a-z0-9]{2,24}$/.test(currency)) {
    res.status(400).json({ error: "Invalid currency code." });
    return;
  }

  const minimumDepositUsd = await getMinimumDepositUsd();
  try {
    const url = `${NOWPAYMENTS_BASE_URL}/min-amount?currency_from=${encodeURIComponent(currency)}&currency_to=${encodeURIComponent(currency)}&fiat_equivalent=usd`;
    const npRes = await fetch(url, { headers: { "x-api-key": apiKey } });
    if (!npRes.ok) {
      res.json({ minAmountUsd: minimumDepositUsd, minAmountCrypto: null });
      return;
    }
    const data = (await npRes.json()) as { min_amount?: number; fiat_equivalent?: number };
    const fiatMin = typeof data.fiat_equivalent === "number" && Number.isFinite(data.fiat_equivalent)
      ? Math.ceil(data.fiat_equivalent * 100) / 100
      : minimumDepositUsd;
    res.json({
      minAmountUsd: Math.max(minimumDepositUsd, fiatMin),
      minAmountCrypto: typeof data.min_amount === "number" ? data.min_amount : null,
    });
  } catch (err) {
    req.log.warn({ err, currency }, "Failed to fetch NOWPayments min-amount");
    res.json({ minAmountUsd: minimumDepositUsd, minAmountCrypto: null });
  }
});

router.get("/deposits", async (req, res): Promise<void> => {
  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }

  try {
    const rows = await db
      .select()
      .from(depositsTable)
      .where(eq(depositsTable.userId, userId))
      .orderBy(desc(depositsTable.createdAt))
      .limit(50);

    const balanceUsd = rows
      .filter((r) => r.status === "finished" || r.status === "confirmed")
      .reduce((sum, r) => sum + Number(r.priceAmount), 0);

    res.json({
      deposits: rows.map(serializeDeposit),
      balanceUsd: Math.round(balanceUsd * 100) / 100,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to load user deposits");
    res.status(500).json({ error: "Failed to load deposits." });
  }
});

router.post("/deposits", async (req, res): Promise<void> => {
  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }

  const apiKey = getApiKey();
  if (!apiKey) {
    res.status(503).json({ error: "NOWPayments API key is not configured." });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const payCurrency = typeof body.payCurrency === "string" ? body.payCurrency.trim().toLowerCase() : "";
  const coinSymbol = typeof body.coinSymbol === "string" ? body.coinSymbol.trim().toUpperCase() : "";
  const coinName = typeof body.coinName === "string" ? body.coinName.trim() : coinSymbol;
  const networkName = typeof body.networkName === "string" ? body.networkName.trim() : `${coinName} Network`;
  const amountUsd = Number(body.amountUsd);

  if (!payCurrency || !/^[a-z0-9]{2,24}$/.test(payCurrency) || !coinSymbol) {
    res.status(400).json({ error: "Please select a valid coin and network." });
    return;
  }

  const minimumDepositUsd = await getMinimumDepositUsd();
  let effectiveMinimumUsd = minimumDepositUsd;
  try {
    const minimumUrl = `${NOWPAYMENTS_BASE_URL}/min-amount?currency_from=${encodeURIComponent(payCurrency)}&currency_to=${encodeURIComponent(payCurrency)}&fiat_equivalent=usd`;
    const minimumRes = await fetch(minimumUrl, { headers: { "x-api-key": apiKey } });
    if (minimumRes.ok) {
      const minimumData = await minimumRes.json() as { fiat_equivalent?: number };
      if (typeof minimumData.fiat_equivalent === "number" && Number.isFinite(minimumData.fiat_equivalent)) {
        effectiveMinimumUsd = Math.max(effectiveMinimumUsd, Math.ceil(minimumData.fiat_equivalent * 100) / 100);
      }
    }
  } catch (err) {
    req.log.warn({ err, payCurrency }, "Failed to verify NOWPayments minimum before deposit creation");
  }
  if (!Number.isFinite(amountUsd) || amountUsd < effectiveMinimumUsd || amountUsd > MAX_DEPOSIT_USD) {
    res.status(400).json({ error: `Deposit amount must be between $${effectiveMinimumUsd.toFixed(2)} and $${MAX_DEPOSIT_USD.toLocaleString()}.` });
    return;
  }

  const roundedUsd = Math.round(amountUsd * 100) / 100;
  const orderId = `loofy_${randomBytes(8).toString("hex")}`;
  const callbackUrl = getCallbackUrl(req);

  try {
    const payload: Record<string, unknown> = {
      price_amount: roundedUsd,
      price_currency: "usd",
      pay_currency: payCurrency,
      order_id: orderId,
      order_description: "Loofy.cc Cards Account Deposit",
    };
    if (callbackUrl) {
      payload.ipn_callback_url = callbackUrl;
    }

    const npRes = await fetch(`${NOWPAYMENTS_BASE_URL}/payment`, {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const npData = (await npRes.json()) as {
      payment_id?: string | number;
      payment_status?: string;
      pay_address?: string;
      payin_extra_id?: string | null;
      pay_amount?: number | string;
      pay_currency?: string;
      price_amount?: number;
      expiration_estimate_date?: string | null;
      valid_until?: string | null;
      message?: string;
    };

    if (!npRes.ok || !npData.payment_id || !npData.pay_address) {
      req.log.warn({ status: npRes.status, message: npData.message, payCurrency }, "NOWPayments payment creation rejected");
      res.status(npRes.status >= 400 && npRes.status < 500 ? 400 : 502).json({
        error: npData.message || "NOWPayments could not create a deposit invoice for this coin and amount.",
      });
      return;
    }

    const expiresRaw = npData.expiration_estimate_date || npData.valid_until;
    const expiresDate = expiresRaw ? new Date(expiresRaw) : new Date(Date.now() + 20 * 60 * 1000);
    const validExpiresAt = Number.isNaN(expiresDate.getTime()) ? null : expiresDate;

    const [inserted] = await db
      .insert(depositsTable)
      .values({
        userId,
        paymentId: String(npData.payment_id),
        orderId,
        priceAmount: roundedUsd.toFixed(2),
        priceCurrency: "usd",
        payAmount: String(npData.pay_amount ?? ""),
        payCurrency: (npData.pay_currency || payCurrency).toLowerCase(),
        coinSymbol,
        coinName,
        networkName,
        payAddress: npData.pay_address,
        payinExtraId: npData.payin_extra_id ? String(npData.payin_extra_id) : null,
        status: npData.payment_status || "waiting",
        expiresAt: validExpiresAt,
      })
      .returning();

    res.status(201).json({ deposit: serializeDeposit(inserted) });
  } catch (err) {
    req.log.error({ err }, "Failed to create NOWPayments deposit");
    res.status(502).json({ error: "Failed to communicate with NOWPayments." });
  }
});

router.get("/deposits/history", async (req, res): Promise<void> => {
  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }

  try {
    const [cryptoRows, manualRows] = await Promise.all([
      db
        .select()
        .from(depositsTable)
        .where(eq(depositsTable.userId, userId))
        .orderBy(desc(depositsTable.createdAt))
        .limit(200),
      db
        .select()
        .from(manualDepositRequestsTable)
        .where(eq(manualDepositRequestsTable.userId, userId))
        .orderBy(desc(manualDepositRequestsTable.createdAt))
        .limit(200),
    ]);

    const normalizeCryptoStatus = (s: string): "paid" | "pending" | "expired" | "failed" => {
      if (s === "finished" || s === "confirmed") return "paid";
      if (s === "expired") return "expired";
      if (s === "failed" || s === "refunded") return "failed";
      return "pending";
    };

    const normalizeManualStatus = (s: string): "paid" | "pending" | "expired" | "rejected" => {
      if (s === "completed") return "paid";
      if (s === "expired") return "expired";
      if (s === "rejected") return "rejected";
      return "pending";
    };

    const combined = [
      ...cryptoRows.map((row) => ({
        id: `crypto-${row.id}`,
        orderId: row.orderId,
        depositId: row.paymentId,
        method: `${row.coinSymbol} (${row.networkName})`,
        amountUsd: Number(row.priceAmount),
        status: normalizeCryptoStatus(row.status),
        rawStatus: row.status,
        transactionId: row.paymentId,
        createdAt: row.createdAt.toISOString(),
      })),
      ...manualRows.map((row) => {
        return {
          id: `manual-${row.id}`,
          orderId: `manual-${row.method}-${row.note}`,
          depositId: row.note,
          method: manualMethodLabel(row.method),
          amountUsd: Number(row.amountUsd),
          status: normalizeManualStatus(row.status),
          rawStatus: row.status,
          transactionId: row.note,
          createdAt: row.createdAt.toISOString(),
        };
      }),
    ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    res.set("Cache-Control", "no-store, max-age=0");
    res.json({ deposits: combined });
  } catch (err) {
    req.log.error({ err }, "Failed to load deposit history");
    res.status(500).json({ error: "Failed to load deposit history." });
  }
});

router.get("/deposits/manual", async (req, res): Promise<void> => {
  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }

  try {
    const rows = await db
      .select()
      .from(manualDepositRequestsTable)
      .where(eq(manualDepositRequestsTable.userId, userId))
      .orderBy(desc(manualDepositRequestsTable.createdAt))
      .limit(50);

    res.json({
      requests: rows.map(serializeManualRequest),
      recipients: await getManualRecipients(),
      minAmountUsd: await getMinimumDepositUsd(),
      maxAmountUsd: MANUAL_MAX_DEPOSIT_USD,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to load manual deposit requests");
    res.status(500).json({ error: "Failed to load deposit requests." });
  }
});

router.post("/deposits/manual", async (req, res): Promise<void> => {
  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const method = ["cashapp", "chime", "applepay", "zelle"].includes(String(body.method))
    ? String(body.method) as "cashapp" | "chime" | "applepay" | "zelle"
    : null;
  const amountUsd = Number(body.amountUsd);

  if (!method) {
    res.status(400).json({ error: "Select a valid deposit method." });
    return;
  }

  const minimumDepositUsd = await getMinimumDepositUsd();
  if (!Number.isFinite(amountUsd) || amountUsd < minimumDepositUsd || amountUsd > MANUAL_MAX_DEPOSIT_USD) {
    res.status(400).json({
      error: `Deposit amount must be between $${minimumDepositUsd.toFixed(2)} and $${MANUAL_MAX_DEPOSIT_USD}.`,
    });
    return;
  }

  const roundedUsd = Math.round(amountUsd * 100) / 100;
  const recipients = await getManualRecipients();
  const recipient = recipients[method];
  if (!recipient) {
    res.status(400).json({ error: `${manualMethodLabel(method)} deposits are not currently configured.` });
    return;
  }

  try {
    let inserted: ManualDepositRequest | undefined;
    for (let attempt = 0; attempt < 5; attempt++) {
      const note = generateDepositNote();
      try {
        const rows = await db
          .insert(manualDepositRequestsTable)
          .values({
            userId,
            method,
            amountUsd: roundedUsd.toFixed(2),
            note,
            recipient,
            status: "pending",
            expiresAt: null,
          })
          .returning();
        inserted = rows[0];
        break;
      } catch (insertErr: unknown) {
        const code = (insertErr as { code?: string })?.code;
        if (code !== "23505" || attempt === 4) throw insertErr;
      }
    }

    if (!inserted) {
      res.status(500).json({ error: "Could not create deposit request." });
      return;
    }

    res.status(201).json({ request: serializeManualRequest(inserted) });
  } catch (err) {
    req.log.error({ err, method }, "Failed to create manual deposit request");
    res.status(500).json({ error: "Failed to create deposit request." });
  }
});

router.get("/deposits/:paymentId", async (req, res): Promise<void> => {
  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }

  const paymentId = req.params.paymentId?.trim();
  if (!paymentId) {
    res.status(400).json({ error: "Missing payment ID." });
    return;
  }

  try {
    const [existing] = await db
      .select()
      .from(depositsTable)
      .where(and(eq(depositsTable.paymentId, paymentId), eq(depositsTable.userId, userId)))
      .limit(1);

    if (!existing) {
      res.status(404).json({ error: "Deposit not found." });
      return;
    }

    const apiKey = getApiKey();
    if (apiKey && !["finished", "failed", "refunded", "expired"].includes(existing.status)) {
      const npRes = await fetch(`${NOWPAYMENTS_BASE_URL}/payment/${encodeURIComponent(paymentId)}`, {
        headers: { "x-api-key": apiKey },
      });
      if (npRes.ok) {
        const npData = (await npRes.json()) as {
          payment_status?: string;
          actually_paid?: number | string | null;
        };
        const nextStatus = npData.payment_status || existing.status;
        const nextActuallyPaid =
          npData.actually_paid !== undefined && npData.actually_paid !== null
            ? String(npData.actually_paid)
            : existing.actuallyPaid;

        if (nextStatus !== existing.status || nextActuallyPaid !== existing.actuallyPaid) {
          const [updated] = await db
            .update(depositsTable)
            .set({
              status: nextStatus,
              actuallyPaid: nextActuallyPaid,
              updatedAt: new Date(),
            })
            .where(eq(depositsTable.id, existing.id))
            .returning();
          if (nextStatus === "finished" || nextStatus === "confirmed") {
            await creditReferralRewardIfEligible(
              updated.userId,
              `crypto:${updated.paymentId}`,
              Number(updated.priceAmount),
            );
          }
          res.json({ deposit: serializeDeposit(updated) });
          return;
        }
      }
    }

    res.json({ deposit: serializeDeposit(existing) });
  } catch (err) {
    req.log.error({ err, paymentId }, "Failed to fetch deposit status");
    res.status(500).json({ error: "Failed to check deposit status." });
  }
});

router.post("/deposits/ipn", async (req, res): Promise<void> => {
  const ipnSecret = getIpnSecret();
  if (!ipnSecret) {
    req.log.error("NOWPayments IPN secret is not configured");
    res.status(503).json({ error: "IPN secret not configured." });
    return;
  }

  const signature = req.get("x-nowpayments-sig");
  if (!verifyIpnSignature(req.body, signature, ipnSecret)) {
    req.log.warn("Rejected NOWPayments IPN with invalid signature");
    res.status(401).json({ error: "Invalid IPN signature." });
    return;
  }

  const payload = req.body as {
    payment_id?: string | number;
    payment_status?: string;
    actually_paid?: number | string | null;
  };

  if (!payload.payment_id || !payload.payment_status) {
    res.status(400).json({ error: "Missing payment_id or payment_status." });
    return;
  }

  try {
    const [updated] = await db
      .update(depositsTable)
      .set({
        status: payload.payment_status,
        actuallyPaid:
          payload.actually_paid !== undefined && payload.actually_paid !== null
            ? String(payload.actually_paid)
            : undefined,
        updatedAt: new Date(),
      })
      .where(eq(depositsTable.paymentId, String(payload.payment_id)))
      .returning();

    if (
      updated &&
      (payload.payment_status === "finished" || payload.payment_status === "confirmed")
    ) {
      await creditReferralRewardIfEligible(
        updated.userId,
        `crypto:${updated.paymentId}`,
        Number(updated.priceAmount),
      );
    }

    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err, paymentId: payload.payment_id }, "Failed to process NOWPayments IPN");
    res.status(500).json({ error: "Failed to update deposit." });
  }
});

export default router;
