import { Router } from "express";
import { Prisma, UserStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../../lib/prisma";
import { hashPassword, verifyPassword } from "../../lib/password";
import { signAccessToken } from "../../lib/auth-token";
import { validate } from "../../middleware/validate";
import { asyncHandler } from "../../utils/async-handler";
import { ApiError } from "../../utils/api-error";

const mobileSchema = z.string().regex(/^[6-9]\d{9}$/, "Invalid mobile number.");

const registerBody = z.object({
  name: z.string().min(2).max(80),
  mobile: mobileSchema,
  email: z.string().email().optional(),
  password: z
    .string()
    .min(8)
    .max(64)
    .regex(/[A-Z]/, "Password needs an uppercase letter.")
    .regex(/[a-z]/, "Password needs a lowercase letter.")
    .regex(/\d/, "Password needs a number.")
});

const loginBody = z.object({
  mobile: mobileSchema,
  password: z.string().min(8).max(64)
});

export const authRouter = Router();

authRouter.post(
  "/register",
  validate({ body: registerBody }),
  asyncHandler(async (req, res) => {
    const orConditions: Prisma.UserWhereInput[] = [{ mobile: req.body.mobile }];
    if (req.body.email) {
      orConditions.push({ email: req.body.email });
    }

    const existing = await prisma.user.findFirst({
      where: { OR: orConditions }
    });

    if (existing) {
      throw new ApiError(409, "User already exists with this mobile/email.");
    }

    const passwordHash = await hashPassword(req.body.password);

    const user = await prisma.user.create({
      data: {
        name: req.body.name,
        mobile: req.body.mobile,
        email: req.body.email,
        passwordHash,
        wallet: {
          create: {
            balance: 0,
            holdBalance: 0
          }
        }
      }
    });

    const token = signAccessToken({
      sub: user.id,
      role: user.role,
      mobile: user.mobile
    });

    return res.status(201).json({
      success: true,
      message: "Registration successful.",
      data: {
        token,
        user: {
          id: user.id,
          name: user.name,
          mobile: user.mobile,
          email: user.email,
          role: user.role
        }
      }
    });
  })
);

authRouter.post(
  "/login",
  validate({ body: loginBody }),
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({ where: { mobile: req.body.mobile } });
    if (!user) {
      throw new ApiError(401, "Invalid mobile or password.");
    }
    if (user.status === UserStatus.BLOCKED) {
      throw new ApiError(403, "User account is blocked.");
    }

    const passwordOk = await verifyPassword(req.body.password, user.passwordHash);
    if (!passwordOk) {
      throw new ApiError(401, "Invalid mobile or password.");
    }

    const token = signAccessToken({
      sub: user.id,
      role: user.role,
      mobile: user.mobile
    });

    return res.json({
      success: true,
      message: "Login successful.",
      data: {
        token,
        user: {
          id: user.id,
          name: user.name,
          mobile: user.mobile,
          email: user.email,
          role: user.role,
          status: user.status
        }
      }
    });
  })
);
