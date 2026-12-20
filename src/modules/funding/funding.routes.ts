import { Router } from "express";

import { requireRole } from "../../middleware/require-role.ts";
import fundingController from "./funding.controller.ts";

export const fundingRouter = Router();

// Funding page is private: any signed-in user can see all funds and give one.
fundingRouter.get(
  "/",
  requireRole("DONOR", "VOLUNTEER", "ADMIN"),
  fundingController.listFundings
);
fundingRouter.post(
  "/init",
  requireRole("DONOR", "VOLUNTEER", "ADMIN"),
  fundingController.initFunding
);

// Provider notifications (SSLCommerz posts here).
fundingRouter.post("/success", fundingController.completeFunding);
fundingRouter.post("/failure", fundingController.failFunding);
fundingRouter.post("/ipn", fundingController.completeFunding);
