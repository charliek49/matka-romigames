import type { NextFunction, Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { ApiError } from "../utils/api-error";
import { env } from "../config/env";

export function errorHandler(error: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (error instanceof ApiError) {
    return res.status(error.statusCode).json({
      success: false,
      message: error.message,
      details: error.details || null
    });
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return res.status(400).json({
      success: false,
      message: "Database operation failed.",
      details: env.NODE_ENV === "development" ? error.message : null
    });
  }

  if (error instanceof Error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error.",
      details: env.NODE_ENV === "development" ? error.message : null
    });
  }

  return res.status(500).json({
    success: false,
    message: "Unknown server error."
  });
}
