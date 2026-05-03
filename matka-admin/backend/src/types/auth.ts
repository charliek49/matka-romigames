import { Role } from "@prisma/client";

export type AuthTokenPayload = {
  sub: string;
  role: Role;
  mobile: string;
};
