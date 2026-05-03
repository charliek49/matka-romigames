import { Prisma } from "@prisma/client";
import { ApiError } from "./api-error";

export function toDecimal(value: number | string | Prisma.Decimal): Prisma.Decimal {
  if (value instanceof Prisma.Decimal) {
    return value;
  }

  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    throw new ApiError(400, "Invalid amount.");
  }

  return new Prisma.Decimal(numeric.toFixed(2));
}

export function decimalToNumber(value: Prisma.Decimal | null | undefined): number {
  if (!value) {
    return 0;
  }
  return Number(value.toFixed(2));
}
