import { Router, type IRouter } from "express";
import healthRouter from "./health";
import captchaRouter from "./captcha";
import depositsRouter from "./deposits";
import redeemRouter from "./redeem";
import referralsRouter from "./referrals";
import leaderboardRouter from "./leaderboard";
import vipRouter from "./vip";
import ticketsRouter from "./tickets";
import roleApplicationsRouter from "./roleApplications";
import accountSettingsRouter from "./accountSettings";
import giftCardsRouter from "./giftCards";
import adminRouter from "./admin";

const router: IRouter = Router();

router.use(healthRouter);
router.use(captchaRouter);
router.use(depositsRouter);
router.use(redeemRouter);
router.use(referralsRouter);
router.use(leaderboardRouter);
router.use(vipRouter);
router.use(ticketsRouter);
router.use(roleApplicationsRouter);
router.use(accountSettingsRouter);
router.use(giftCardsRouter);
router.use(adminRouter);

export default router;
