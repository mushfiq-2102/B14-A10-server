import { Router } from "express";

import { requireRole } from "../../middleware/require-role.ts";
import chatController from "./chat.controller.ts";

export const chatRouter = Router();

// The assistant is part of the signed-in dashboard.
chatRouter.post(
  "/general",
  requireRole("DONOR", "VOLUNTEER", "ADMIN"),
  chatController.postGeneral
);
