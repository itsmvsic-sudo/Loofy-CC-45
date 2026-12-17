import { Router, type IRouter } from "express";
import healthRouter from "./health";
import captchaRouter from "./captcha";
import depositsRouter from "./deposits";
import redeemRouter from "./redeem";
import referralsRouter from "./referrals";
import leaderboardRouter from "./leaderboard";

const router: IRouter = Router();

router.use(healthRouter);
router.use(captchaRouter);
router.use(depositsRouter);
router.use(redeemRouter);
router.use(referralsRouter);
router.use(leaderboardRouter);

export default router;
