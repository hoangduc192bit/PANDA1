import { Router } from "express";
import multer from "multer";
import { getCurrentUserId } from "../http/auth.js";
import { createContentSchema, idParamSchema } from "../validators/content.js";
import { ContentService } from "../services/contentService.js";
import { ResultService } from "../services/resultService.js";
import { extractFromPdf, extractFromImage } from "../services/fileExtractionService.js";
import { HttpError } from "../http/errors.js";

export const contentRoutes = Router();

// multer: store in memory (max 20MB)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ["application/pdf", "image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Chỉ chấp nhận file PDF hoặc ảnh (JPG, PNG, WEBP, HEIC)."));
    }
  }
});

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

// New: upload a PDF or image file
contentRoutes.post("/upload", upload.single("file"), async (req, res, next) => {
  try {
    const userId = await getCurrentUserId(req);
    const file = req.file;
    if (!file) {
      throw new HttpError(400, "Không tìm thấy file. Hãy gửi field 'file' dạng multipart/form-data.");
    }

    let rawText: string;
    if (file.mimetype === "application/pdf") {
      rawText = await extractFromPdf(file.buffer);
    } else {
      // image/*
      rawText = await extractFromImage(file.buffer, file.mimetype);
    }

    res.status(201).json(await ContentService.createFromText(userId, rawText));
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
