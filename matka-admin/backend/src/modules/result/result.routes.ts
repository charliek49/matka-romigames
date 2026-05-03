import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../lib/prisma";
import { validate } from "../../middleware/validate";
import { asyncHandler } from "../../utils/async-handler";

const resultQuery = z.object({
  gameId: z.string().optional(),
  limit: z.coerce.number().int().positive().max(100).optional()
});

export const resultRouter = Router();

resultRouter.get(
  "/",
  validate({ query: resultQuery }),
  asyncHandler(async (req, res) => {
    const query = req.query as z.infer<typeof resultQuery>;
    const limit = query.limit || 50;
    const results = await prisma.result.findMany({
      where: query.gameId ? { gameId: query.gameId } : undefined,
      include: {
        game: { select: { id: true, name: true } },
        declaredBy: { select: { id: true, name: true, mobile: true } }
      },
      orderBy: [{ sessionDate: "desc" }, { createdAt: "desc" }],
      take: limit
    });

    return res.json({
      success: true,
      data: results
    });
  })
);
