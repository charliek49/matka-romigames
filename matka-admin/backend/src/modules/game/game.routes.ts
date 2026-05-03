import { Router } from "express";
import { GameStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../../lib/prisma";
import { asyncHandler } from "../../utils/async-handler";
import { validate } from "../../middleware/validate";
import { ApiError } from "../../utils/api-error";

const listGamesQuery = z.object({
  status: z.nativeEnum(GameStatus).optional()
});

export const gameRouter = Router();

gameRouter.get(
  "/",
  validate({ query: listGamesQuery }),
  asyncHandler(async (req, res) => {
    const query = req.query as z.infer<typeof listGamesQuery>;
    const games = await prisma.game.findMany({
      where: query.status ? { status: query.status } : undefined,
      orderBy: { createdAt: "desc" }
    });

    return res.json({ success: true, data: games });
  })
);

gameRouter.get(
  "/:gameId",
  asyncHandler(async (req, res) => {
    const game = await prisma.game.findUnique({ where: { id: String(req.params.gameId) } });
    if (!game) {
      throw new ApiError(404, "Game not found.");
    }
    return res.json({ success: true, data: game });
  })
);
