import { Router } from "express";
import { getCurrentUserId } from "../http/auth.js";
import { createContentSchema, idParamSchema } from "../validators/content.js";
import { ContentService } from "../services/contentService.js";
import { ResultService } from "../services/resultService.js";

export const contentRoutes = Router();

contentRoutes.get("/", async (req, res, next) => {
  try {
    const userId = await getCurrentUserId(req);
    res.json({ items: await ContentService.list(userId) });
  } catch (error) {
    next(error);
  }
});

contentRoutes.post("/", async (req, res, next) => {
  try {
    const userId = await getCurrentUserId(req);
    const body = createContentSchema.parse(req.body);
    res.status(201).json(await ContentService.createFromText(userId, body.raw_text));
  } catch (error) {
    next(error);
  }
});

contentRoutes.get("/:id/session", async (req, res, next) => {
  try {
    const userId = await getCurrentUserId(req);
    const params = idParamSchema.parse(req.params);
    res.json(await ContentService.getSession(userId, params.id));
  } catch (error) {
    next(error);
  }
});

contentRoutes.get("/:id/result", async (req, res, next) => {
  try {
    const userId = await getCurrentUserId(req);
    const params = idParamSchema.parse(req.params);
    res.json(await ResultService.get(userId, params.id));
  } catch (error) {
    next(error);
  }
});
