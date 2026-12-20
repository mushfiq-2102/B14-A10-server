import { GoogleGenAI } from "@google/genai";

import { getGeminiKey } from "../../config/env.ts";

let client: GoogleGenAI | null = null;

/** Creates the Gemini client on first use so a missing key never stops the API. */
export function getGemini() {
  const { gemini_api_key: apiKey, gemini_model: model } = getGeminiKey();

  if (!apiKey || !model) {
    throw new Error("GEMINI_API_KEY and GEMINI_AI_MODEL must be set.");
  }

  client ??= new GoogleGenAI({ apiKey });
  return { ai: client, geminiModel: model };
}
