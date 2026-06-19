import type { Request } from "express";
import { z } from "zod";
import { config } from "../config.js";
import { HttpError } from "./errors.js";

const userIdSchema = z.string().uuid();

export function getUserId(req: Request): string {
  const header = req.header("x-user-id");
  const userId = header && header.trim().length > 0 ? header.trim() : config.devUserId;
  const parsed = userIdSchema.safeParse(userId);
  if (!parsed.success) {
    throw new HttpError(header ? 400 : 401, "Valid user id is required");
  }
  return parsed.data;
}
