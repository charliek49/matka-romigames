import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../lib/prisma";
import { authenticate } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { asyncHandler } from "../../utils/async-handler";
import { ApiError } from "../../utils/api-error";

const updateProfileBody = z.object({
  name: z.string().min(2).max(80).optional(),
  email: z.string().email().optional()
});

export const userRouter = Router();

userRouter.get(
  "/me",
  authenticate,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.sub },
      include: { wallet: true }
    });

    if (!user) {
      throw new ApiError(404, "User not found.");
    }

    return res.json({
      success: true,
      data: {
        id: user.id,
        name: user.name,
        mobile: user.mobile,
        email: user.email,
        role: user.role,
        status: user.status,
        wallet: user.wallet
      }
    });
  })
);

userRouter.patch(
  "/me",
  authenticate,
  validate({ body: updateProfileBody }),
  asyncHandler(async (req, res) => {
    const user = await prisma.user.update({
      where: { id: req.user!.sub },
      data: {
        name: req.body.name,
        email: req.body.email
      }
    });

    return res.json({
      success: true,
      message: "Profile updated.",
      data: {
        id: user.id,
        name: user.name,
        mobile: user.mobile,
        email: user.email,
        role: user.role,
        status: user.status
      }
    });
  })
);
