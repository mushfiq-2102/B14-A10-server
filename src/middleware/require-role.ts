import { ObjectId } from "mongodb";
import type { NextFunction, Request, Response } from "express";

import { sendError } from "../lib/http-error.ts";
import {
  isRole,
  isUserStatus,
  type Role,
  type UserStatus,
} from "../lib/roles.ts";
import { verifyAccessToken } from "../lib/token.ts";
import { userCollection } from "../modules/identity/user.model.ts";

export interface Viewer {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: UserStatus;
}

/** Reads the authenticated viewer that `requireRole` stored for the request. */
export function viewerFrom(res: Response): Viewer | null {
  const session = res.locals.session as { user?: Viewer } | undefined;
  return session?.user ?? null;
}

/**
 * Protects a private route with a JWT access token
 * (`Authorization: Bearer <token>`). The token only identifies the user; the
 * role and status are always read from the persisted account record, so a role
 * change or a block takes effect immediately and is never trusted from the
 * client.
 */
export function requireRole(...allowed: Role[]) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const header = req.get("authorization") ?? "";
      const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";

      const userId = token ? await verifyAccessToken(token) : null;
      if (!userId || !ObjectId.isValid(userId)) {
        sendError(res, 401, "UNAUTHENTICATED", "Authentication required.");
        return;
      }

      const user = await userCollection.findOne({ _id: new ObjectId(userId) });
      if (!user) {
        sendError(res, 401, "UNAUTHENTICATED", "Authentication required.");
        return;
      }

      const status = isUserStatus(user.status) ? user.status : "active";
      if (!isRole(user.role) || !allowed.includes(user.role)) {
        sendError(
          res,
          403,
          "FORBIDDEN",
          "You do not have permission to perform this action."
        );
        return;
      }

      const viewer: Viewer = {
        id: user._id.toHexString(),
        name: user.name,
        email: user.email,
        role: user.role,
        status,
      };
      res.locals.session = { user: viewer };
      next();
    } catch (error) {
      next(error);
    }
  };
}
