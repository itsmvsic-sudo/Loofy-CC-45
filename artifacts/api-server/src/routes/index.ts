import { Router, type IRouter } from "express";
import healthRouter from "./health";
import captchaRouter from "./captcha";
import depositsRouter from "./deposits";
import redeemRouter from "./redeem";

const router: IRouter = Router();

router.use(healthRouter);
router.use(captchaRouter);
router.use(depositsRouter);
router.use(redeemRouter);

export default router;
