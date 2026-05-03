import type { NextFunction, Request, Response } from "express";
import { Role } from "@prisma/client";
import { verifyAccessToken } from "../lib/auth-token";
import { ApiError } from "../utils/api-error";

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader) return null;
  const [scheme, token] = authHeader.split(" ");
  if (scheme !== "Bearer" || !token) return null;
  return token;
}

export function authenticate(req: Request, _res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  if (!token) {
    return next(new ApiError(401, "Missing or invalid authorization token."));
  }

  try {
    req.user = verifyAccessToken(token);
    return next();
  } catch (_error) {
    return next(new ApiError(401, "Invalid or expired token."));
  }
}

export function authorize(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new ApiError(401, "Unauthorized."));
    }
    if (!roles.includes(req.user.role)) {
      return next(new ApiError(403, "Forbidden."));
    }
    return next();
  };
}
