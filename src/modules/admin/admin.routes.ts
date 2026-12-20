import { Router } from "express";

import { requireRole } from "../../middleware/require-role.ts";
import adminController from "./admin.controller.ts";

export const adminRouter = Router();

// Home page statistics for Admin and Volunteer. Read-only.
adminRouter.get(
  "/dashboard/summary",
  requireRole("ADMIN", "VOLUNTEER"),
  adminController.getDashboardSummary
);
