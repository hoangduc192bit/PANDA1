import { Router } from "express";
import { getCurrentUserId } from "../http/auth.js";
import { reviewScheduleSchema } from "../validators/content.js";
import { ResultService } from "../services/resultService.js";
import { ReviewService } from "../services/reviewService.js";

export const reviewRoutes = Router();

reviewRoutes.post("/schedule", async (req, res, next) => {
  try {
    const userId = await getCurrentUserId(req);
    const body = reviewScheduleSchema.parse(req.body);
    if (body.accuracy === undefined) {
      return res.json(await ResultService.get(userId, body.content_item_id));
    }
    return res.json(await ReviewService.schedule(userId, body.content_item_id, body.accuracy));
  } catch (error) {
    next(error);
  }
});

reviewRoutes.get("/due", async (req, res, next) => {
  try {
    const userId = await getCurrentUserId(req);
    res.json({ items: await ReviewService.due(userId) });
  } catch (error) {
    next(error);
  }
});
