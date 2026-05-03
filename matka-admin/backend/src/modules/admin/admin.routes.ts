import { Router } from "express";
import {
  BetStatus,
  GameStatus,
  Prisma,
  Role,
  TransactionStatus,
  TransactionType,
  UserStatus
} from "@prisma/client";
import { z } from "zod";
import { env } from "../../config/env";
import { prisma } from "../../lib/prisma";
import { authenticate, authorize } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { asyncHandler } from "../../utils/async-handler";
import { ApiError } from "../../utils/api-error";
import { decimalToNumber, toDecimal } from "../../utils/money";
import { parsePagination } from "../../utils/paginate";

const createGameBody = z.object({
  name: z.string().min(2).max(80),
  marketType: z.string().min(2).max(30),
  openTime: z.string().regex(/^\d{2}:\d{2}$/),
  closeTime: z.string().regex(/^\d{2}:\d{2}$/),
  minBet: z.number().positive().max(100000),
  maxBet: z.number().positive().max(1000000),
  status: z.nativeEnum(GameStatus).default(GameStatus.OPEN)
});

const updateGameBody = createGameBody.partial();

const updateUserStatusBody = z.object({
  status: z.nativeEnum(UserStatus)
});

const listQuery = z.object({
  page: z.coerce.number().int().positive().optional(),
  pageSize: z.coerce.number().int().positive().optional()
});

const listTransactionsQuery = z.object({
  page: z.coerce.number().int().positive().optional(),
  pageSize: z.coerce.number().int().positive().optional(),
  status: z.nativeEnum(TransactionStatus).optional(),
  type: z.nativeEnum(TransactionType).optional()
});

const actionBody = z.object({
  note: z.string().max(250).optional(),
  rejectedReason: z.string().max(250).optional()
});

const declareResultBody = z.object({
  gameId: z.string().min(1),
  sessionDate: z.string().optional(),
  openPanna: z.string().regex(/^\d{3}$/),
  jodi: z.string().regex(/^\d{2}$/),
  closePanna: z.string().regex(/^\d{3}$/)
});

function getPayoutMultiplier(type: string): number {
  switch (type.toUpperCase()) {
    case "SINGLE":
      return env.ODDS_SINGLE;
    case "JODI":
      return env.ODDS_JODI;
    case "PANNA":
      return env.ODDS_PANNA;
    default:
      return 0;
  }
}

function isWinningBet(type: string, number: string, openPanna: string, jodi: string, closePanna: string): boolean {
  const normalizedType = type.toUpperCase();
  if (normalizedType === "JODI") {
    return number === jodi;
  }
  if (normalizedType === "SINGLE") {
    return jodi.includes(number);
  }
  if (normalizedType === "PANNA") {
    return number === openPanna || number === closePanna;
  }
  return false;
}

function normalizeSessionDate(dateString?: string): Date {
  if (!dateString) {
    const now = new Date();
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  }
  const d = new Date(`${dateString}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime())) {
    throw new ApiError(400, "Invalid sessionDate. Use YYYY-MM-DD.");
  }
  return d;
}

export const adminRouter = Router();

adminRouter.use(authenticate, authorize(Role.SUPER_ADMIN, Role.ADMIN));

adminRouter.get(
  "/dashboard",
  asyncHandler(async (_req, res) => {
    const [users, activeUsers, games, openGames, pendingWithdrawals, pendingDeposits, pendingBets] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { status: UserStatus.ACTIVE } }),
      prisma.game.count(),
      prisma.game.count({ where: { status: GameStatus.OPEN } }),
      prisma.walletTransaction.count({
        where: { type: TransactionType.WITHDRAWAL, status: TransactionStatus.PENDING }
      }),
      prisma.walletTransaction.count({
        where: { type: TransactionType.DEPOSIT, status: TransactionStatus.PENDING }
      }),
      prisma.bet.count({ where: { status: BetStatus.PENDING } })
    ]);

    return res.json({
      success: true,
      data: {
        users,
        activeUsers,
        games,
        openGames,
        pendingWithdrawals,
        pendingDeposits,
        pendingBets
      }
    });
  })
);

adminRouter.get(
  "/users",
  validate({ query: listQuery }),
  asyncHandler(async (req, res) => {
    const query = req.query as z.infer<typeof listQuery>;
    const { page, pageSize, skip } = parsePagination(query);
    const [items, total] = await Promise.all([
      prisma.user.findMany({
        include: { wallet: true },
        orderBy: { createdAt: "desc" },
        skip,
        take: pageSize
      }),
      prisma.user.count()
    ]);

    return res.json({
      success: true,
      data: {
        items: items.map((item) => ({
          ...item,
          passwordHash: undefined,
          wallet: item.wallet
            ? {
                ...item.wallet,
                balance: decimalToNumber(item.wallet.balance),
                holdBalance: decimalToNumber(item.wallet.holdBalance)
              }
            : null
        })),
        pagination: { page, pageSize, total }
      }
    });
  })
);

adminRouter.patch(
  "/users/:userId/status",
  validate({ body: updateUserStatusBody }),
  asyncHandler(async (req, res) => {
    const user = await prisma.user.update({
      where: { id: String(req.params.userId) },
      data: { status: req.body.status }
    });
    return res.json({
      success: true,
      message: `User status updated to ${user.status}.`
    });
  })
);

adminRouter.get(
  "/games",
  asyncHandler(async (_req, res) => {
    const games = await prisma.game.findMany({ orderBy: { createdAt: "desc" } });
    return res.json({ success: true, data: games });
  })
);

adminRouter.post(
  "/games",
  validate({ body: createGameBody }),
  asyncHandler(async (req, res) => {
    if (req.body.maxBet < req.body.minBet) {
      throw new ApiError(400, "maxBet must be greater than minBet.");
    }
    const game = await prisma.game.create({
      data: {
        ...req.body,
        minBet: toDecimal(req.body.minBet),
        maxBet: toDecimal(req.body.maxBet)
      }
    });
    return res.status(201).json({ success: true, data: game });
  })
);

adminRouter.patch(
  "/games/:gameId",
  validate({ body: updateGameBody }),
  asyncHandler(async (req, res) => {
    const data: Prisma.GameUpdateInput = { ...req.body };
    if (req.body.minBet !== undefined) data.minBet = toDecimal(req.body.minBet);
    if (req.body.maxBet !== undefined) data.maxBet = toDecimal(req.body.maxBet);

    const game = await prisma.game.update({
      where: { id: String(req.params.gameId) },
      data
    });
    return res.json({ success: true, data: game });
  })
);

adminRouter.get(
  "/transactions",
  validate({ query: listTransactionsQuery }),
  asyncHandler(async (req, res) => {
    const query = req.query as z.infer<typeof listTransactionsQuery>;
    const { page, pageSize, skip } = parsePagination(query);
    const where = {
      status: query.status,
      type: query.type
    };

    const [items, total] = await Promise.all([
      prisma.walletTransaction.findMany({
        where,
        include: {
          user: {
            select: { id: true, name: true, mobile: true }
          }
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: pageSize
      }),
      prisma.walletTransaction.count({ where })
    ]);

    return res.json({
      success: true,
      data: {
        items: items.map((item) => ({
          ...item,
          amount: decimalToNumber(item.amount),
          balanceBefore: decimalToNumber(item.balanceBefore || undefined),
          balanceAfter: decimalToNumber(item.balanceAfter || undefined)
        })),
        pagination: { page, pageSize, total }
      }
    });
  })
);

adminRouter.post(
  "/transactions/:transactionId/approve",
  validate({ body: actionBody }),
  asyncHandler(async (req, res) => {
    const adminId = req.user!.sub;
    const transactionId = String(req.params.transactionId);

    const txn = await prisma.$transaction(async (tx) => {
      const current = await tx.walletTransaction.findUnique({
        where: { id: transactionId }
      });
      if (!current) throw new ApiError(404, "Transaction not found.");
      if (current.status !== TransactionStatus.PENDING) {
        throw new ApiError(400, "Only pending transactions can be approved.");
      }

      if (current.type === TransactionType.DEPOSIT) {
        const wallet = await tx.wallet.findUnique({
          where: { userId: current.userId }
        });
        if (!wallet) throw new ApiError(404, "Wallet not found.");

        const balanceBefore = wallet.balance;
        const balanceAfter = wallet.balance.add(current.amount);
        await tx.wallet.update({
          where: { userId: current.userId },
          data: { balance: balanceAfter }
        });

        return tx.walletTransaction.update({
          where: { id: current.id },
          data: {
            status: TransactionStatus.APPROVED,
            approvedById: adminId,
            approvedAt: new Date(),
            balanceBefore,
            balanceAfter,
            note: req.body.note || current.note
          }
        });
      }

      if (current.type === TransactionType.WITHDRAWAL) {
        const wallet = await tx.wallet.findUnique({
          where: { userId: current.userId }
        });
        if (!wallet) throw new ApiError(404, "Wallet not found.");
        if (wallet.holdBalance.lessThan(current.amount)) {
          throw new ApiError(400, "Wallet hold balance is lower than requested withdrawal.");
        }

        await tx.wallet.update({
          where: { userId: current.userId },
          data: { holdBalance: wallet.holdBalance.sub(current.amount) }
        });

        return tx.walletTransaction.update({
          where: { id: current.id },
          data: {
            status: TransactionStatus.APPROVED,
            approvedById: adminId,
            approvedAt: new Date(),
            note: req.body.note || current.note
          }
        });
      }

      throw new ApiError(400, `Approval not supported for transaction type ${current.type}.`);
    });

    return res.json({
      success: true,
      message: "Transaction approved.",
      data: {
        id: txn.id,
        status: txn.status
      }
    });
  })
);

adminRouter.post(
  "/transactions/:transactionId/reject",
  validate({ body: actionBody }),
  asyncHandler(async (req, res) => {
    const adminId = req.user!.sub;
    const transactionId = String(req.params.transactionId);

    const txn = await prisma.$transaction(async (tx) => {
      const current = await tx.walletTransaction.findUnique({
        where: { id: transactionId }
      });
      if (!current) throw new ApiError(404, "Transaction not found.");
      if (current.status !== TransactionStatus.PENDING) {
        throw new ApiError(400, "Only pending transactions can be rejected.");
      }

      if (current.type === TransactionType.WITHDRAWAL) {
        const wallet = await tx.wallet.findUnique({
          where: { userId: current.userId }
        });
        if (!wallet) throw new ApiError(404, "Wallet not found.");
        if (wallet.holdBalance.lessThan(current.amount)) {
          throw new ApiError(400, "Wallet hold balance is lower than requested withdrawal.");
        }

        await tx.wallet.update({
          where: { userId: current.userId },
          data: {
            holdBalance: wallet.holdBalance.sub(current.amount),
            balance: wallet.balance.add(current.amount)
          }
        });
      }

      return tx.walletTransaction.update({
        where: { id: current.id },
        data: {
          status: TransactionStatus.REJECTED,
          approvedById: adminId,
          approvedAt: new Date(),
          rejectedReason: req.body.rejectedReason || "Rejected by admin",
          note: req.body.note || current.note
        }
      });
    });

    return res.json({
      success: true,
      message: "Transaction rejected.",
      data: {
        id: txn.id,
        status: txn.status
      }
    });
  })
);

adminRouter.get(
  "/bets",
  validate({ query: listQuery }),
  asyncHandler(async (req, res) => {
    const query = req.query as z.infer<typeof listQuery>;
    const { page, pageSize, skip } = parsePagination(query);
    const [items, total] = await Promise.all([
      prisma.bet.findMany({
        include: {
          user: { select: { id: true, name: true, mobile: true } },
          game: { select: { id: true, name: true } }
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: pageSize
      }),
      prisma.bet.count()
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

adminRouter.post(
  "/results/declare",
  validate({ body: declareResultBody }),
  asyncHandler(async (req, res) => {
    const sessionDate = normalizeSessionDate(req.body.sessionDate);
    const declaredById = req.user!.sub;

    const outcome = await prisma.$transaction(async (tx) => {
      const game = await tx.game.findUnique({ where: { id: req.body.gameId } });
      if (!game) throw new ApiError(404, "Game not found.");

      const result = await tx.result.upsert({
        where: {
          gameId_sessionDate: {
            gameId: req.body.gameId,
            sessionDate
          }
        },
        update: {
          openPanna: req.body.openPanna,
          jodi: req.body.jodi,
          closePanna: req.body.closePanna,
          declaredById
        },
        create: {
          gameId: req.body.gameId,
          sessionDate,
          openPanna: req.body.openPanna,
          jodi: req.body.jodi,
          closePanna: req.body.closePanna,
          declaredById
        }
      });

      const pendingBets = await tx.bet.findMany({
        where: {
          gameId: req.body.gameId,
          status: BetStatus.PENDING
        }
      });

      let winners = 0;
      let settled = 0;
      let totalPayout = new Prisma.Decimal(0);

      for (const bet of pendingBets) {
        const didWin = isWinningBet(
          bet.type,
          bet.number,
          req.body.openPanna,
          req.body.jodi,
          req.body.closePanna
        );

        let status: BetStatus = BetStatus.LOST;

        if (didWin) {
          const multiplier = getPayoutMultiplier(bet.type);
          const payout = bet.amount.mul(multiplier);
          const wallet = await tx.wallet.findUnique({ where: { userId: bet.userId } });
          if (!wallet) throw new ApiError(404, "Wallet not found while settling bet.");

          const balanceBefore = wallet.balance;
          const balanceAfter = wallet.balance.add(payout);
          await tx.wallet.update({
            where: { userId: bet.userId },
            data: { balance: balanceAfter }
          });

          await tx.walletTransaction.create({
            data: {
              userId: bet.userId,
              approvedById: declaredById,
              betId: bet.id,
              type: TransactionType.WIN_CREDIT,
              status: TransactionStatus.APPROVED,
              amount: payout,
              balanceBefore,
              balanceAfter,
              reference: `WIN-${bet.id}`,
              note: `Payout for ${bet.type} bet`
            }
          });

          winners += 1;
          totalPayout = totalPayout.add(payout);
          status = BetStatus.WON;
        }

        await tx.bet.update({
          where: { id: bet.id },
          data: {
            status,
            settledAt: new Date(),
            resultId: result.id
          }
        });
        settled += 1;
      }

      return {
        result,
        stats: {
          settled,
          winners,
          losers: settled - winners,
          totalPayout: decimalToNumber(totalPayout)
        }
      };
    });

    return res.json({
      success: true,
      message: "Result declared and pending bets settled.",
      data: outcome
    });
  })
);
