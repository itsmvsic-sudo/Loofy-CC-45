import { Router, type IRouter } from "express";
import healthRouter from "./health";
import captchaRouter from "./captcha";

const router: IRouter = Router();

router.use(healthRouter);
router.use(captchaRouter);

export default router;
