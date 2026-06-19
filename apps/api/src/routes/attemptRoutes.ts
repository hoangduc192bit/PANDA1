import { Router } from "express";
import { getUserId } from "../http/auth.js";
import { AttemptService } from "../services/attemptService.js";
import { attemptSchema } from "../validators/content.js";

export const attemptRoutes = Router();

attemptRoutes.post("/", async (req, res, next) => {
  try {
    const userId = getUserId(req);
    const body = attemptSchema.parse(req.body);
    res.status(201).json(await AttemptService.record(userId, body));
  } catch (error) {
    next(error);
  }
});

