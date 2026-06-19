import type { Request } from "express";
import { config } from "../config.js";

export function getUserId(req: Request): string {
  const header = req.header("x-user-id");
  return header && header.trim().length > 0 ? header.trim() : config.devUserId;
}

