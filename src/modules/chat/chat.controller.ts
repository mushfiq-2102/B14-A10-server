import type { Request, Response } from "express";

import { getGeminiKey } from "../../config/env.ts";
import { sendError } from "../../lib/http-error.ts";
import { answerChatMessage } from "./chat.service.ts";

const MAX_MESSAGE_LENGTH = 2000;

/** A short, key-free description of an upstream failure that is safe to show. */
function describeFailure(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  const { gemini_api_key: apiKey } = getGeminiKey();
  const redacted = apiKey ? raw.split(apiKey).join("[redacted]") : raw;
  return redacted.replace(/\s+/g, " ").trim().slice(0, 200);
}

const postGeneral = async (req: Request, res: Response) => {
  const message =
    typeof req.body?.message === "string" ? req.body.message.trim() : "";

  if (!message) {
    sendError(res, 400, "VALIDATION_ERROR", "Message is required.");
    return;
  }

  if (message.length > MAX_MESSAGE_LENGTH) {
    sendError(
      res,
      400,
      "VALIDATION_ERROR",
      `Message must be ${MAX_MESSAGE_LENGTH} characters or fewer.`
    );
    return;
  }

  const { gemini_api_key: apiKey, gemini_model: model } = getGeminiKey();
  if (!apiKey || !model) {
    sendError(
      res,
      503,
      "CHAT_NOT_CONFIGURED",
      "The assistant is not configured yet: GEMINI_API_KEY and GEMINI_AI_MODEL must be set on the server."
    );
    return;
  }

  try {
    const reply = await answerChatMessage(message);
    res.send({ message: reply });
  } catch (error) {
    console.error("chat reply failed", error);
    sendError(
      res,
      502,
      "UPSTREAM_ERROR",
      `The assistant is unavailable right now (${describeFailure(error)}).`
    );
  }
};

export default { postGeneral };
