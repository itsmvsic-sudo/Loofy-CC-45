import { randomBytes } from "node:crypto";
import { Router, type IRouter } from "express";
import { getAuth } from "@clerk/express";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import {
  db,
  depositsTable,
  giftCardOrdersTable,
  giftCardsTable,
  manualDepositRequestsTable,
  redeemCodesTable,
  referralRewardsTable,
  type GiftCard,
  type GiftCardOrder,
} from "@workspace/db";

const router: IRouter = Router();

const DEFAULT_VANILLA_GIFT_CARDS = [
  {
    sku: "VAN-VISA-25-DIG",
    cardNumber: "4097 58** **** 4821",
    bin: "409758",
    issuer: "Sutton Bank",
    name: "Vanilla Visa eGift Card $25",
    brand: "VISA",
    cardType: "PREPAID EGIFT",
    denominationUsd: "25.00",
    activationFeeUsd: "3.95",
    priceUsd: "28.95",
    region: "US",
    currency: "USD",
    delivery: "Instant Digital",
    category: "Instant eGift",
    stock: 142,
    refundable: true,
    description:
      "Digital Vanilla Visa Prepaid eGift Card usable online and in mobile wallets across the United States. Funds do not expire.",
  },
  {
    sku: "VAN-VISA-50-DIG",
    cardNumber: "4118 10** **** 7394",
    bin: "411810",
    issuer: "Pathward, N.A.",
    name: "Vanilla Visa eGift Card $50",
    brand: "VISA",
    cardType: "PREPAID EGIFT",
    denominationUsd: "50.00",
    activationFeeUsd: "4.95",
    priceUsd: "54.95",
    region: "US",
    currency: "USD",
    delivery: "Instant Digital",
    category: "Instant eGift",
    stock: 118,
    refundable: true,
    description:
      "Instant digital Vanilla Visa Prepaid eGift Card accepted at millions of US online retailers and digital storefronts.",
  },
  {
    sku: "VAN-VISA-100-DIG",
    cardNumber: "4358 80** **** 6150",
    bin: "435880",
    issuer: "The Bancorp Bank, N.A.",
    name: "Vanilla Visa eGift Card $100",
    brand: "VISA",
    cardType: "PREPAID EGIFT",
    denominationUsd: "100.00",
    activationFeeUsd: "5.95",
    priceUsd: "105.95",
    region: "US",
    currency: "USD",
    delivery: "Instant Digital",
    category: "Instant eGift",
    stock: 94,
    refundable: true,
    description:
      "Standard $100 Vanilla Visa eGift Card with instant code delivery and zero inactivity fees.",
  },
  {
    sku: "VAN-VISA-200-DIG",
    cardNumber: "4847 18** **** 9042",
    bin: "484718",
    issuer: "Sutton Bank",
    name: "Vanilla Visa eGift Card $200",
    brand: "VISA",
    cardType: "PREPAID EGIFT",
    denominationUsd: "200.00",
    activationFeeUsd: "5.95",
    priceUsd: "205.95",
    region: "US",
    currency: "USD",
    delivery: "Instant Digital",
    category: "Instant eGift",
    stock: 63,
    refundable: true,
    description:
      "High-value $200 Vanilla Visa eGift Card ready for immediate online spending anywhere Visa debit is accepted in the US.",
  },
  {
    sku: "VAN-MC-25-DIG",
    cardNumber: "5113 40** **** 3194",
    bin: "511340",
    issuer: "Pathward, N.A.",
    name: "Vanilla Mastercard eGift Card $25",
    brand: "MASTERCARD",
    cardType: "PREPAID EGIFT",
    denominationUsd: "25.00",
    activationFeeUsd: "3.95",
    priceUsd: "28.95",
    region: "US",
    currency: "USD",
    delivery: "Instant Digital",
    category: "Instant eGift",
    stock: 109,
    refundable: true,
    description:
      "Digital Vanilla Mastercard Prepaid eGift Card for everyday online shopping, subscriptions, and gifting.",
  },
  {
    sku: "VAN-MC-50-DIG",
    cardNumber: "5332 48** **** 8472",
    bin: "533248",
    issuer: "The Bancorp Bank, N.A.",
    name: "Vanilla Mastercard eGift Card $50",
    brand: "MASTERCARD",
    cardType: "PREPAID EGIFT",
    denominationUsd: "50.00",
    activationFeeUsd: "4.95",
    priceUsd: "54.95",
    region: "US",
    currency: "USD",
    delivery: "Instant Digital",
    category: "Instant eGift",
    stock: 87,
    refundable: true,
    description:
      "Instant $50 Vanilla Mastercard eGift Card accepted online across the United States.",
  },
  {
    sku: "VAN-MC-100-DIG",
    cardNumber: "5432 75** **** 2068",
    bin: "543275",
    issuer: "Sutton Bank",
    name: "Vanilla Mastercard eGift Card $100",
    brand: "MASTERCARD",
    cardType: "PREPAID EGIFT",
    denominationUsd: "100.00",
    activationFeeUsd: "5.95",
    priceUsd: "105.95",
    region: "US",
    currency: "USD",
    delivery: "Instant Digital",
    category: "Instant eGift",
    stock: 76,
    refundable: true,
    description:
      "Digital $100 Vanilla Mastercard Prepaid Card with instant order fulfillment and balance lookup support.",
  },
  {
    sku: "VAN-VISA-50-PHY",
    cardNumber: "4030 25** **** 5519",
    bin: "403025",
    issuer: "Sunrise Banks, N.A.",
    name: "Vanilla Visa Prepaid Physical $50",
    brand: "VISA",
    cardType: "PREPAID PHYSICAL",
    denominationUsd: "50.00",
    activationFeeUsd: "4.95",
    priceUsd: "54.95",
    region: "US",
    currency: "USD",
    delivery: "Physical Mail",
    category: "Standard Prepaid",
    stock: 52,
    refundable: false,
    description:
      "Classic physical Vanilla Visa Gift Card in retail carrier sleeve, usable in-store and online nationwide.",
  },
  {
    sku: "VAN-VISA-100-PHY",
    cardNumber: "4511 29** **** 1836",
    bin: "451129",
    issuer: "The Bancorp Bank, N.A.",
    name: "Vanilla Visa Prepaid Physical $100",
    brand: "VISA",
    cardType: "PREPAID PHYSICAL",
    denominationUsd: "100.00",
    activationFeeUsd: "5.95",
    priceUsd: "105.95",
    region: "US",
    currency: "USD",
    delivery: "Physical Mail",
    category: "Standard Prepaid",
    stock: 41,
    refundable: false,
    description:
      "Physical $100 Vanilla Visa Gift Card shipped in sealed packaging for in-person or online purchases.",
  },
  {
    sku: "VAN-VISA-250-PHY",
    cardNumber: "4147 20** **** 6704",
    bin: "414720",
    issuer: "Pathward, N.A.",
    name: "Vanilla Visa Prepaid Physical $250",
    brand: "VISA",
    cardType: "PREPAID PHYSICAL",
    denominationUsd: "250.00",
    activationFeeUsd: "6.95",
    priceUsd: "256.95",
    region: "US",
    currency: "USD",
    delivery: "Physical Mail",
    category: "Standard Prepaid",
    stock: 28,
    refundable: false,
    description:
      "Premium $250 physical Vanilla Visa Prepaid Gift Card for larger retail purchases and gifting.",
  },
  {
    sku: "VAN-VISA-500-CORP",
    cardNumber: "4791 26** **** 9281",
    bin: "479126",
    issuer: "The Bancorp Bank, N.A.",
    name: "Vanilla Visa Corporate Reward $500",
    brand: "VISA",
    cardType: "PREPAID EGIFT",
    denominationUsd: "500.00",
    activationFeeUsd: "6.95",
    priceUsd: "506.95",
    region: "US",
    currency: "USD",
    delivery: "Instant Digital",
    category: "Corporate Bulk",
    stock: 19,
    refundable: true,
    description:
      "Maximum-denomination $500 Vanilla Visa Prepaid eGift designed for employee rewards, incentives, and bulk gifting.",
  },
  {
    sku: "VAN-MC-250-CORP",
    cardNumber: "5253 62** **** 4417",
    bin: "525362",
    issuer: "Sunrise Banks, N.A.",
    name: "Vanilla Mastercard Corporate Reward $250",
    brand: "MASTERCARD",
    cardType: "PREPAID EGIFT",
    denominationUsd: "250.00",
    activationFeeUsd: "6.95",
    priceUsd: "256.95",
    region: "US",
    currency: "USD",
    delivery: "Instant Digital",
    category: "Corporate Bulk",
    stock: 34,
    refundable: true,
    description:
      "Digital $250 Vanilla Mastercard corporate reward card with instant delivery and receipt documentation.",
  },
  {
    sku: "VAN-VISA-100-HOL",
    cardNumber: "4217 83** **** 7930",
    bin: "421783",
    issuer: "Sutton Bank",
    name: "Vanilla Visa Holiday Edition $100",
    brand: "VISA",
    cardType: "PREPAID EGIFT",
    denominationUsd: "100.00",
    activationFeeUsd: "4.95",
    priceUsd: "104.95",
    region: "US",
    currency: "USD",
    delivery: "Instant Digital",
    category: "Holiday Edition",
    stock: 85,
    refundable: true,
    description:
      "Festive holiday-themed $100 Vanilla Visa eGift Card with discounted seasonal activation fee.",
  },
  {
    sku: "VAN-VISA-100-CA",
    cardNumber: "4600 12** **** 3625",
    bin: "460012",
    issuer: "Peoples Trust Company",
    name: "Vanilla Visa Prepaid Canada $100",
    brand: "VISA",
    cardType: "PREPAID EGIFT",
    denominationUsd: "100.00",
    activationFeeUsd: "5.95",
    priceUsd: "105.95",
    region: "CA",
    currency: "CAD",
    delivery: "Instant Digital",
    category: "Canada Prepaid",
    stock: 64,
    refundable: true,
    description:
      "Canadian-region Vanilla Visa Prepaid eGift Card denominated for merchants across Canada.",
  },
  {
    sku: "VAN-MC-50-CA",
    cardNumber: "5178 05** **** 8149",
    bin: "517805",
    issuer: "Peoples Trust Company",
    name: "Vanilla Mastercard Prepaid Canada $50",
    brand: "MASTERCARD",
    cardType: "PREPAID EGIFT",
    denominationUsd: "50.00",
    activationFeeUsd: "4.95",
    priceUsd: "54.95",
    region: "CA",
    currency: "CAD",
    delivery: "Instant Digital",
    category: "Canada Prepaid",
    stock: 57,
    refundable: true,
    description:
      "Canadian-region $50 Vanilla Mastercard Prepaid eGift Card with instant digital delivery.",
  },
  {
    sku: "VAN-VISA-100-UK",
    cardNumber: "4916 32** **** 5083",
    bin: "491632",
    issuer: "PrePay Technologies Ltd",
    name: "Vanilla Visa Prepaid UK £100 Eq.",
    brand: "VISA",
    cardType: "PREPAID EGIFT",
    denominationUsd: "125.00",
    activationFeeUsd: "5.95",
    priceUsd: "130.95",
    region: "UK",
    currency: "GBP",
    delivery: "Instant Digital",
    category: "UK & EU Prepaid",
    stock: 39,
    refundable: true,
    description:
      "United Kingdom Vanilla Visa Prepaid eGift Card valid at UK online merchants supporting Visa prepaid.",
  },
];

const DEFAULT_CARD_META_BY_SKU = new Map(
  DEFAULT_VANILLA_GIFT_CARDS.map((card) => [
    card.sku,
    { cardNumber: card.cardNumber, bin: card.bin, issuer: card.issuer },
  ]),
);

let seedPromise: Promise<void> | null = null;

async function ensureGiftCardsSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = (async () => {
      const existing = await db
        .select({
          id: giftCardsTable.id,
          sku: giftCardsTable.sku,
          brand: giftCardsTable.brand,
          region: giftCardsTable.region,
          cardNumber: giftCardsTable.cardNumber,
          bin: giftCardsTable.bin,
          issuer: giftCardsTable.issuer,
        })
        .from(giftCardsTable);
      if (existing.length === 0) {
        await db
          .insert(giftCardsTable)
          .values(DEFAULT_VANILLA_GIFT_CARDS)
          .onConflictDoNothing({ target: giftCardsTable.sku });
      } else {
        for (const row of existing) {
          if (!row.cardNumber || !row.bin || !row.issuer) {
            const preset = DEFAULT_CARD_META_BY_SKU.get(row.sku);
            const fallbackBin = row.brand === "MASTERCARD" ? "511340" : "409758";
            const bin = row.bin || preset?.bin || fallbackBin;
            const suffix = String(1000 + ((row.id * 7919) % 9000));
            const cardNumber =
              row.cardNumber ||
              preset?.cardNumber ||
              `${bin.slice(0, 4)} ${bin.slice(4, 6)}** **** ${suffix}`;
            const fallbackIssuer =
              row.region === "CA"
                ? "Peoples Trust Company"
                : row.region === "UK"
                  ? "PrePay Technologies Ltd"
                  : "Sutton Bank";
            const issuer = row.issuer || preset?.issuer || fallbackIssuer;
            await db
              .update(giftCardsTable)
              .set({ cardNumber, bin, issuer })
              .where(eq(giftCardsTable.id, row.id));
          }
        }
      }
    })().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  await seedPromise;
}

function serializeGiftCard(row: GiftCard) {
  return {
    id: row.id,
    sku: row.sku,
    cardNumber: row.cardNumber,
    bin: row.bin,
    issuer: row.issuer,
    name: row.name,
    brand: row.brand,
    cardType: row.cardType,
    denominationUsd: Number(row.denominationUsd),
    activationFeeUsd: Number(row.activationFeeUsd),
    priceUsd: Number(row.priceUsd),
    region: row.region,
    currency: row.currency,
    delivery: row.delivery,
    category: row.category,
    stock: row.stock,
    refundable: row.refundable,
    description: row.description,
  };
}

function serializeOrder(row: GiftCardOrder) {
  return {
    id: row.id,
    orderCode: row.orderCode,
    cardId: row.cardId,
    sku: row.sku,
    cardName: row.cardName,
    brand: row.brand,
    denominationUsd: Number(row.denominationUsd),
    unitPriceUsd: Number(row.unitPriceUsd),
    quantity: row.quantity,
    totalPriceUsd: Number(row.totalPriceUsd),
    status: row.status,
    createdAt: row.createdAt.toISOString(),
  };
}

async function computeUserAvailableBalance(userId: string): Promise<number> {
  const [cryptoRows, manualRows, redeemedRows, referralRewardRows, orderRows] =
    await Promise.all([
      db.select().from(depositsTable).where(eq(depositsTable.userId, userId)),
      db
        .select()
        .from(manualDepositRequestsTable)
        .where(eq(manualDepositRequestsTable.userId, userId)),
      db
        .select()
        .from(redeemCodesTable)
        .where(eq(redeemCodesTable.redeemedBy, userId)),
      db
        .select()
        .from(referralRewardsTable)
        .where(eq(referralRewardsTable.referrerUserId, userId)),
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

  let paidAmountUsd = 0;
  for (const row of cryptoRows) {
    if (row.status === "finished" || row.status === "confirmed") {
      paidAmountUsd += Number(row.priceAmount);
    }
  }
  for (const row of manualRows) {
    if (row.status === "completed") {
      paidAmountUsd += Number(row.amountUsd);
    }
  }
  const redeemedAmountUsd = redeemedRows.reduce(
    (sum, r) => sum + Number(r.amountUsd),
    0,
  );
  const referralRewardsUsd = referralRewardRows.reduce(
    (sum, r) => sum + Number(r.rewardAmountUsd),
    0,
  );
  const spentAmountUsd = orderRows.reduce(
    (sum, r) => sum + Number(r.totalPriceUsd),
    0,
  );

  return (
    Math.round(
      Math.max(
        0,
        paidAmountUsd + redeemedAmountUsd + referralRewardsUsd - spentAmountUsd,
      ) * 100,
    ) / 100
  );
}

router.get("/gift-cards", async (req, res): Promise<void> => {
  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }

  try {
    await ensureGiftCardsSeeded();

    const rows = await db
      .select()
      .from(giftCardsTable)
      .where(eq(giftCardsTable.isActive, true))
      .orderBy(asc(giftCardsTable.denominationUsd), asc(giftCardsTable.id));

    const categoryMap = new Map<string, number>();
    for (const row of rows) {
      categoryMap.set(row.category, (categoryMap.get(row.category) ?? 0) + 1);
    }
    const categories = Array.from(categoryMap.entries()).map(([name, count]) => ({
      name,
      count,
    }));

    res.set("Cache-Control", "no-store, max-age=0");
    res.json({
      cards: rows.map(serializeGiftCard),
      categories,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to load Vanilla prepaid gift cards");
    res.status(500).json({ error: "Failed to load gift cards." });
  }
});

router.get("/gift-cards/orders", async (req, res): Promise<void> => {
  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }

  try {
    const rows = await db
      .select()
      .from(giftCardOrdersTable)
      .where(eq(giftCardOrdersTable.userId, userId))
      .orderBy(desc(giftCardOrdersTable.createdAt))
      .limit(100);

    res.set("Cache-Control", "no-store, max-age=0");
    res.json({ orders: rows.map(serializeOrder) });
  } catch (err) {
    req.log.error({ err }, "Failed to load gift card orders");
    res.status(500).json({ error: "Failed to load gift card orders." });
  }
});

router.post("/gift-cards/purchase", async (req, res): Promise<void> => {
  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }

  const body = req.body as {
    items?: Array<{ cardId?: unknown; quantity?: unknown }>;
  };

  if (!Array.isArray(body?.items) || body.items.length === 0) {
    res.status(400).json({ error: "Select at least one gift card to purchase." });
    return;
  }

  if (body.items.length > 25) {
    res.status(400).json({ error: "You can purchase up to 25 items at a time." });
    return;
  }

  const normalized = new Map<number, number>();
  for (const item of body.items) {
    const cardId = Number(item?.cardId);
    const quantity = item?.quantity === undefined ? 1 : Number(item.quantity);
    if (!Number.isInteger(cardId) || cardId <= 0) {
      res.status(400).json({ error: "Invalid gift card selection." });
      return;
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
      res.status(400).json({ error: "Quantity must be between 1 and 10 per card." });
      return;
    }
    normalized.set(cardId, (normalized.get(cardId) ?? 0) + quantity);
  }

  const cardIds = Array.from(normalized.keys());

  try {
    await ensureGiftCardsSeeded();

    const cards = await db
      .select()
      .from(giftCardsTable)
      .where(
        and(eq(giftCardsTable.isActive, true), inArray(giftCardsTable.id, cardIds)),
      );

    if (cards.length !== cardIds.length) {
      res.status(404).json({ error: "One or more selected gift cards are no longer available." });
      return;
    }

    let grandTotalUsd = 0;
    for (const card of cards) {
      const qty = normalized.get(card.id) ?? 0;
      if (card.stock < qty) {
        res.status(409).json({
          error: `Insufficient stock for ${card.name} (${card.stock} left).`,
        });
        return;
      }
      grandTotalUsd += Number(card.priceUsd) * qty;
    }
    grandTotalUsd = Math.round(grandTotalUsd * 100) / 100;

    const availableBalanceUsd = await computeUserAvailableBalance(userId);
    if (availableBalanceUsd < grandTotalUsd) {
      res.status(402).json({
        error: `Insufficient balance. Need $${grandTotalUsd.toFixed(2)}, available $${availableBalanceUsd.toFixed(2)}.`,
        requiredUsd: grandTotalUsd,
        availableBalanceUsd,
      });
      return;
    }

    const createdOrders = await db.transaction(async (tx) => {
      const insertedRows: GiftCardOrder[] = [];
      for (const card of cards) {
        const qty = normalized.get(card.id) ?? 1;
        const [decremented] = await tx
          .update(giftCardsTable)
          .set({ stock: sql`${giftCardsTable.stock} - ${qty}` })
          .where(
            and(
              eq(giftCardsTable.id, card.id),
              sql`${giftCardsTable.stock} >= ${qty}`,
            ),
          )
          .returning();

        if (!decremented) {
          throw new Error(`OUT_OF_STOCK:${card.name}`);
        }

        const totalPriceUsd = Math.round(Number(card.priceUsd) * qty * 100) / 100;
        const orderCode = `VAN-${randomBytes(4).toString("hex").toUpperCase()}`;

        const [order] = await tx
          .insert(giftCardOrdersTable)
          .values({
            orderCode,
            userId,
            cardId: card.id,
            sku: card.sku,
            cardName: card.name,
            brand: card.brand,
            denominationUsd: card.denominationUsd,
            unitPriceUsd: card.priceUsd,
            quantity: qty,
            totalPriceUsd: totalPriceUsd.toFixed(2),
            status: "completed",
          })
          .returning();

        insertedRows.push(order);
      }
      return insertedRows;
    });

    const newBalanceUsd = await computeUserAvailableBalance(userId);

    res.status(201).json({
      orders: createdOrders.map(serializeOrder),
      totalChargedUsd: grandTotalUsd,
      balanceUsd: newBalanceUsd,
    });
  } catch (err) {
    if (err instanceof Error && err.message.startsWith("OUT_OF_STOCK:")) {
      res.status(409).json({
        error: `${err.message.slice("OUT_OF_STOCK:".length)} just went out of stock.`,
      });
      return;
    }
    req.log.error({ err }, "Failed to purchase Vanilla prepaid gift cards");
    res.status(500).json({ error: "Could not complete gift card purchase." });
  }
});

export default router;
