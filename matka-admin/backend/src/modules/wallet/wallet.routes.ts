import { Router } from "express";
import { Prisma, TransactionStatus, TransactionType, UserStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../../lib/prisma";
import { authenticate } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { asyncHandler } from "../../utils/async-handler";
import { ApiError } from "../../utils/api-error";
import { toDecimal, decimalToNumber } from "../../utils/money";
import { parsePagination } from "../../utils/paginate";

const amountBody = z.object({
  amount: z.number().positive().max(1000000),
  reference: z.string().max(120).optional(),
  note: z.string().max(250).optional()
});

const listTxnQuery = z.object({
  page: z.coerce.number().int().positive().optional(),
  pageSize: z.coerce.number().int().positive().optional(),
  status: z.nativeEnum(TransactionStatus).optional(),
  type: z.nativeEnum(TransactionType).optional()
});

export const walletRouter = Router();

walletRouter.use(authenticate);

walletRouter.get(
  "/summary",
  asyncHandler(async (req, res) => {
    const wallet = await prisma.wallet.findUnique({
      where: { userId: req.user!.sub }
    });
    if (!wallet) {
      throw new ApiError(404, "Wallet not found.");
    }

    return res.json({
      success: true,
      data: {
        balance: decimalToNumber(wallet.balance),
        holdBalance: decimalToNumber(wallet.holdBalance),
        availableBalance: decimalToNumber(wallet.balance)
      }
    });
  })
);

walletRouter.get(
  "/transactions",
  validate({ query: listTxnQuery }),
  asyncHandler(async (req, res) => {
    const query = req.query as z.infer<typeof listTxnQuery>;
    const { page, pageSize, skip } = parsePagination(query);
    const where = {
      userId: req.user!.sub,
      status: query.status,
      type: query.type
    };

    const [items, total] = await Promise.all([
      prisma.walletTransaction.findMany({
        where,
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

walletRouter.post(
  "/deposit-request",
  validate({ body: amountBody }),
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({ where: { id: req.user!.sub } });
    if (!user) {
      throw new ApiError(404, "User not found.");
    }
    if (user.status !== UserStatus.ACTIVE) {
      throw new ApiError(403, "User is blocked.");
    }

    const amount = toDecimal(req.body.amount);
    const txn = await prisma.walletTransaction.create({
      data: {
        userId: req.user!.sub,
        type: TransactionType.DEPOSIT,
        status: TransactionStatus.PENDING,
        amount,
        reference: req.body.reference,
        note: req.body.note || "Deposit request created by user"
      }
    });

    return res.status(201).json({
      success: true,
      message: "Deposit request submitted.",
      data: {
        id: txn.id,
        amount: decimalToNumber(txn.amount),
        status: txn.status
      }
    });
  })
);

walletRouter.post(
  "/withdraw-request",
  validate({ body: amountBody }),
  asyncHandler(async (req, res) => {
    const amount = toDecimal(req.body.amount);

    const txn = await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { id: req.user!.sub } });
      if (!user) {
        throw new ApiError(404, "User not found.");
      }
      if (user.status !== UserStatus.ACTIVE) {
        throw new ApiError(403, "User is blocked.");
      }

      const wallet = await tx.wallet.findUnique({
        where: { userId: req.user!.sub }
      });
      if (!wallet) {
        throw new ApiError(404, "Wallet not found.");
      }

      if (wallet.balance.lessThan(amount)) {
        throw new ApiError(400, "Insufficient wallet balance.");
      }

      const balanceBefore = wallet.balance;
      const balanceAfter = wallet.balance.sub(amount);
      const holdAfter = wallet.holdBalance.add(amount);

      await tx.wallet.update({
        where: { userId: req.user!.sub },
        data: {
          balance: balanceAfter,
          holdBalance: holdAfter
        }
      });

      return tx.walletTransaction.create({
        data: {
          userId: req.user!.sub,
          type: TransactionType.WITHDRAWAL,
          status: TransactionStatus.PENDING,
          amount,
          balanceBefore,
          balanceAfter,
          reference: req.body.reference,
          note: req.body.note || "Withdrawal request created by user"
        }
      });
    });

    return res.status(201).json({
      success: true,
      message: "Withdrawal request submitted.",
      data: {
        id: txn.id,
        amount: decimalToNumber(txn.amount),
        status: txn.status
      }
    });
  })
);
