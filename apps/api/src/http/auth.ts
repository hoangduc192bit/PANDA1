import type { Request } from "express";
import { z } from "zod";
import { config } from "../config.js";
import { supabase } from "../db/supabase.js";
import { HttpError } from "./errors.js";

const userIdSchema = z.string().uuid();

export async function getCurrentUserId(req: Request): Promise<string> {
  const token = readBearerToken(req);
  if (token) {
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data.user) {
      throw new HttpError(401, "Invalid authorization token");
    }
    return data.user.id;
  }

  if (!config.allowDevUserFallback) {
    throw new HttpError(401, "Authorization token is required");
  }

  const header = req.header("x-user-id");
  const userId = header && header.trim().length > 0 ? header.trim() : config.devUserId;
  const parsed = userIdSchema.safeParse(userId);
  if (!parsed.success) {
    throw new HttpError(header ? 400 : 401, "Valid user id is required");
  }
  return parsed.data;
}

function readBearerToken(req: Request): string | null {
  const authorization = req.header("authorization");
  if (!authorization) return null;
  const [scheme, token] = authorization.split(" ");
  if (scheme?.toLowerCase() !== "bearer" || !token) return null;
  return token.trim();
}
