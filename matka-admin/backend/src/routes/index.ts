import { Router } from "express";
import { authRouter } from "../modules/auth/auth.routes";
import { userRouter } from "../modules/user/user.routes";
import { gameRouter } from "../modules/game/game.routes";
import { betRouter } from "../modules/bet/bet.routes";
import { walletRouter } from "../modules/wallet/wallet.routes";
import { resultRouter } from "../modules/result/result.routes";
import { adminRouter } from "../modules/admin/admin.routes";

export const apiRouter = Router();

apiRouter.get("/health", (_req, res) => {
  res.json({
    success: true,
    message: "API is healthy.",
    timestamp: new Date().toISOString()
  });
});

apiRouter.use("/auth", authRouter);
apiRouter.use("/users", userRouter);
apiRouter.use("/games", gameRouter);
apiRouter.use("/bets", betRouter);
apiRouter.use("/wallet", walletRouter);
apiRouter.use("/results", resultRouter);
apiRouter.use("/admin", adminRouter);
