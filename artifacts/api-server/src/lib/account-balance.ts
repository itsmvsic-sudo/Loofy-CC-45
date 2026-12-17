import { and, eq } from "drizzle-orm";
import {
  balanceAdjustmentsTable,
  db,
  depositsTable,
  giftCardOrdersTable,
  manualDepositRequestsTable,
  redeemCodesTable,
  referralRewardsTable,
} from "@workspace/db";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
type BalanceExecutor = typeof db | Transaction;

export async function getAccountBalance(
  userId: string,
  executor: BalanceExecutor = db,
): Promise<number> {
  const [cryptoRows, manualRows, redeemedRows, referralRows, orders, adjustments] =
    await Promise.all([
      executor
        .select({ amount: depositsTable.priceAmount, status: depositsTable.status })
        .from(depositsTable)
        .where(eq(depositsTable.userId, userId)),
      executor
        .select({ amount: manualDepositRequestsTable.amountUsd, status: manualDepositRequestsTable.status })
        .from(manualDepositRequestsTable)
        .where(eq(manualDepositRequestsTable.userId, userId)),
      executor
        .select({ amount: redeemCodesTable.amountUsd })
        .from(redeemCodesTable)
        .where(eq(redeemCodesTable.redeemedBy, userId)),
      executor
        .select({ amount: referralRewardsTable.rewardAmountUsd })
        .from(referralRewardsTable)
        .where(eq(referralRewardsTable.referrerUserId, userId)),
      executor
        .select({ amount: giftCardOrdersTable.totalPriceUsd })
        .from(giftCardOrdersTable)
        .where(and(eq(giftCardOrdersTable.userId, userId), eq(giftCardOrdersTable.status, "completed"))),
      executor
        .select({
          direction: balanceAdjustmentsTable.direction,
          amount: balanceAdjustmentsTable.amountUsd,
        })
        .from(balanceAdjustmentsTable)
        .where(eq(balanceAdjustmentsTable.userId, userId)),
    ]);

  const paidDeposits = cryptoRows.reduce(
    (sum, row) => sum + (["finished", "confirmed"].includes(row.status) ? Number(row.amount) : 0),
    0,
  );
  const completedTransfers = manualRows.reduce(
    (sum, row) => sum + (row.status === "completed" ? Number(row.amount) : 0),
    0,
  );
  const redeemed = redeemedRows.reduce((sum, row) => sum + Number(row.amount), 0);
  const referrals = referralRows.reduce((sum, row) => sum + Number(row.amount), 0);
  const spent = orders.reduce((sum, row) => sum + Number(row.amount), 0);
  const adjusted = adjustments.reduce(
    (sum, row) => sum + (row.direction === "credit" ? Number(row.amount) : -Number(row.amount)),
    0,
  );

  return Math.round(Math.max(0, paidDeposits + completedTransfers + redeemed + referrals + adjusted - spent) * 100) / 100;
}
