import { Router } from "express";

import { requireRole } from "../../middleware/require-role.ts";
import tokenController from "./token.controller.ts";
import userController from "./user.controller.ts";

// Session cookie -> JWT access token.
export const authTokenRouter = Router();
authTokenRouter.get("/token", tokenController.issueToken);

// Every signed-in user reads and updates only their own profile.
export const userRouter = Router();
userRouter.get(
  "/me",
  requireRole("DONOR", "VOLUNTEER", "ADMIN"),
  userController.getMe
);
userRouter.patch(
  "/me",
  requireRole("DONOR", "VOLUNTEER", "ADMIN"),
  userController.updateMe
);

// Public donor search (Search page).
export const donorRouter = Router();
donorRouter.get("/", userController.searchDonors);

// Only an authenticated ADMIN may list accounts, block, or change roles.
export const adminUserRouter = Router();
adminUserRouter.use(requireRole("ADMIN"));
adminUserRouter.get("/", userController.listUsers);
adminUserRouter.patch("/:userId/role", userController.changeRole);
adminUserRouter.patch("/:userId/status", userController.changeStatus);
