import { Router } from "express";

import { requireRole } from "../../middleware/require-role.ts";
import donationController from "./donation.controller.ts";

export const donationRouter = Router();

// Public: only pending requests, with card fields.
donationRouter.get("/pending", donationController.listPending);

// Donors create requests (blocked users are rejected by the service).
donationRouter.post(
  "/",
  requireRole("DONOR"),
  donationController.createRequest
);

// A donor sees only their own requests; admin and volunteer see all.
donationRouter.get(
  "/",
  requireRole("DONOR", "VOLUNTEER", "ADMIN"),
  donationController.listRequests
);

// Details page is private: any signed-in user.
donationRouter.get(
  "/:requestId",
  requireRole("DONOR", "VOLUNTEER", "ADMIN"),
  donationController.getRequest
);

// Edit and delete: the owning donor, or an admin. Volunteers cannot.
donationRouter.patch(
  "/:requestId",
  requireRole("DONOR", "ADMIN"),
  donationController.updateRequest
);
donationRouter.delete(
  "/:requestId",
  requireRole("DONOR", "ADMIN"),
  donationController.deleteRequest
);

// Status update: owning donor, admin, or volunteer.
donationRouter.patch(
  "/:requestId/status",
  requireRole("DONOR", "VOLUNTEER", "ADMIN"),
  donationController.changeStatus
);

// Confirming a donation (pending -> inprogress): any signed-in user.
donationRouter.patch(
  "/:requestId/donate",
  requireRole("DONOR", "VOLUNTEER", "ADMIN"),
  donationController.donate
);
