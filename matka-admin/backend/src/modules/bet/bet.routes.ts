import { Router } from "express";
import { BetStatus, GameStatus, TransactionStatus, TransactionType, UserStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../../lib/prisma";
import { authenticate } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { asyncHandler } from "../../utils/async-handler";
import { ApiError } from "../../utils/api-error";
import { decimalToNumber, toDecimal } from "../../utils/money";
import { parsePagination } from "../../utils/paginate";

const betTypeEnum = z.enum(["SINGLE", "JODI", "PANNA"]);

const placeBetBody = z.object({
  gameId: z.string().min(1),
  betType: betTypeEnum,
  number: z.string().min(1).max(3),
  amount: z.number().positive().max(100000)
});

const listBetsQuery = z.object({
  page: z.coerce.number().int().positive().optional(),
  pageSize: z.coerce.number().int().positive().optional(),
  status: z.nativeEnum(BetStatus).optional(),
  gameId: z.string().optional()
});

function assertBetNumber(type: z.infer<typeof betTypeEnum>, number: string) {
  const rules: Record<z.infer<typeof betTypeEnum>, RegExp> = {
    SINGLE: /^\d$/,
    JODI: /^\d{2}$/,
    PANNA: /^\d{3}$/
  };

  if (!rules[type].test(number)) {
    throw new ApiError(400, `Invalid number format for ${type}.`);
  }
}

export const betRouter = Router();

betRouter.use(authenticate);

betRouter.post(
  "/place",
  validate({ body: placeBetBody }),
  asyncHandler(async (req, res) => {
    assertBetNumber(req.body.betType, req.body.number);
    const amount = toDecimal(req.body.amount);

    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { id: req.user!.sub } });
      if (!user) {
        throw new ApiError(404, "User not found.");
      }
      if (user.status !== UserStatus.ACTIVE) {
        throw new ApiError(403, "Blocked users cannot place bets.");
      }

      const game = await tx.game.findUnique({ where: { id: req.body.gameId } });
      if (!game) {
        throw new ApiError(404, "Game not found.");
      }
      if (game.status !== GameStatus.OPEN) {
        throw new ApiError(400, "Game is closed for betting.");
      }
      if (amount.lessThan(game.minBet) || amount.greaterThan(game.maxBet)) {
        throw new ApiError(400, `Bet amount must be between ${game.minBet} and ${game.maxBet}.`);
      }

      const wallet = await tx.wallet.findUnique({ where: { userId: req.user!.sub } });
      if (!wallet) {
        throw new ApiError(404, "Wallet not found.");
      }
      if (wallet.balance.lessThan(amount)) {
        throw new ApiError(400, "Insufficient wallet balance.");
      }

      const bet = await tx.bet.create({
        data: {
          userId: req.user!.sub,
          gameId: game.id,
          type: req.body.betType,
          number: req.body.number,
          amount,
          status: BetStatus.PENDING
        }
      });

      const balanceBefore = wallet.balance;
      const balanceAfter = wallet.balance.sub(amount);

      await tx.wallet.update({
        where: { userId: req.user!.sub },
        data: { balance: balanceAfter }
      });

      await tx.walletTransaction.create({
        data: {
          userId: req.user!.sub,
          betId: bet.id,
          type: TransactionType.BET_DEBIT,
          status: TransactionStatus.APPROVED,
          amount,
          balanceBefore,
          balanceAfter,
          reference: `BET-${bet.id}`,
          note: `Bet placed on ${game.name}`
        }
      });

      return { bet, gameName: game.name };
    });

    return res.status(201).json({
      success: true,
      message: "Bet placed successfully.",
      data: {
        ...result.bet,
        amount: decimalToNumber(result.bet.amount),
        gameName: result.gameName
      }
    });
  })
);

betRouter.get(
  "/my",
  validate({ query: listBetsQuery }),
  asyncHandler(async (req, res) => {
    const query = req.query as z.infer<typeof listBetsQuery>;
    const { page, pageSize, skip } = parsePagination(query);
    const where = {
      userId: req.user!.sub,
      gameId: query.gameId,
      status: query.status
    };

    const [items, total] = await Promise.all([
      prisma.bet.findMany({
        where,
        include: {
          game: {
            select: {
              id: true,
              name: true
            }
          }
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: pageSize
      }),
      prisma.bet.count({ where })
    ]);

    return res.json({
      success: true,
      data: {
        items: items.map((item) => ({
          ...item,
          amount: decimalToNumber(item.amount)
        })),
        pagination: { page, pageSize, total }
      }
    });
  })
);
