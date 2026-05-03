import type { NextFunction, Request, Response } from "express";
import type { ZodError, ZodTypeAny } from "zod";
import { ApiError } from "../utils/api-error";

type Schema = {
  body?: ZodTypeAny;
  query?: ZodTypeAny;
  params?: ZodTypeAny;
};

export function validate(schema: Schema) {
  return (req: Request, _res: Response, next: NextFunction) => {
    try {
      if (schema.body) req.body = schema.body.parse(req.body) as Request["body"];
      if (schema.query) req.query = schema.query.parse(req.query) as Request["query"];
      if (schema.params) req.params = schema.params.parse(req.params) as Request["params"];
      next();
    } catch (error) {
      const zodError = error as ZodError;
      next(new ApiError(400, "Validation failed.", zodError.flatten()));
    }
  };
}
