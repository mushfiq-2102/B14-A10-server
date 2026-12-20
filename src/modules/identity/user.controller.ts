import type { Request, Response } from "express";

import { sendError } from "../../lib/http-error.ts";
import { isRole, isUserStatus } from "../../lib/roles.ts";
import {
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
  OBJECT_ID_PATTERN,
  isBloodGroup,
  parsePositiveInteger,
  text,
} from "../../lib/validation.ts";
import { viewerFrom } from "../../middleware/require-role.ts";
import userService from "./user.service.ts";

const listUsers = async (req: Request, res: Response) => {
  const page = parsePositiveInteger(req.query.page, 1);
  const pageSize = parsePositiveInteger(
    req.query.pageSize,
    DEFAULT_PAGE_SIZE,
    MAX_PAGE_SIZE
  );
  const statusValue = req.query.status;

  if (
    page === null ||
    pageSize === null ||
    (statusValue !== undefined && !isUserStatus(statusValue))
  ) {
    sendError(
      res,
      400,
      "VALIDATION_ERROR",
      `page must be a positive integer, pageSize between 1 and ${MAX_PAGE_SIZE}, and status active or blocked.`
    );
    return;
  }

  const result = await userService.listUsers({
    page,
    pageSize,
    ...(statusValue ? { status: statusValue } : {}),
  });
  const totalPages = Math.ceil(result.totalItems / pageSize);

  res.setHeader("Cache-Control", "no-store");
  res.json({
    data: result.users,
    pagination: {
      page,
      pageSize,
      totalItems: result.totalItems,
      totalPages,
      hasNext: page < totalPages,
    },
  });
};

const changeRole = async (req: Request, res: Response) => {
  const userId = req.params.userId;
  if (typeof userId !== "string" || !OBJECT_ID_PATTERN.test(userId)) {
    sendError(res, 404, "NOT_FOUND", "User not found.");
    return;
  }

  const role = req.body?.role;
  if (!isRole(role)) {
    sendError(
      res,
      400,
      "VALIDATION_ERROR",
      "Role must be DONOR, VOLUNTEER, or ADMIN."
    );
    return;
  }

  const user = await userService.changeRole(userId, role);
  if (!user) {
    sendError(res, 404, "NOT_FOUND", "User not found.");
    return;
  }

  res.json({ data: user });
};

const changeStatus = async (req: Request, res: Response) => {
  const userId = req.params.userId;
  if (typeof userId !== "string" || !OBJECT_ID_PATTERN.test(userId)) {
    sendError(res, 404, "NOT_FOUND", "User not found.");
    return;
  }

  const status = req.body?.status;
  if (!isUserStatus(status)) {
    sendError(
      res,
      400,
      "VALIDATION_ERROR",
      "Status must be active or blocked."
    );
    return;
  }

  const user = await userService.changeStatus(userId, status);
  if (!user) {
    sendError(res, 404, "NOT_FOUND", "User not found.");
    return;
  }

  res.json({ data: user });
};

const getMe = async (_req: Request, res: Response) => {
  const viewer = viewerFrom(res);
  if (!viewer) {
    sendError(res, 401, "UNAUTHENTICATED", "Authentication required.");
    return;
  }

  const user = await userService.getProfile(viewer.id);
  if (!user) {
    sendError(res, 404, "NOT_FOUND", "User not found.");
    return;
  }

  res.setHeader("Cache-Control", "no-store");
  res.json({ data: user });
};

const ALLOWED_PROFILE_FIELDS = new Set([
  "name",
  "image",
  "bloodGroup",
  "district",
  "upazila",
]);

const updateMe = async (req: Request, res: Response) => {
  const viewer = viewerFrom(res);
  if (!viewer) {
    sendError(res, 401, "UNAUTHENTICATED", "Authentication required.");
    return;
  }

  const body = req.body;
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    sendError(res, 400, "VALIDATION_ERROR", "Request body must be a JSON object.");
    return;
  }

  // Email, role, and status are never editable from the profile.
  const unknownField = Object.keys(body).find(
    (field) => !ALLOWED_PROFILE_FIELDS.has(field)
  );
  if (unknownField) {
    sendError(res, 400, "VALIDATION_ERROR", `Unknown field: ${unknownField}.`);
    return;
  }

  const name = text(body.name, "Name", 80);
  if (!name.ok) {
    sendError(res, 400, "VALIDATION_ERROR", name.error);
    return;
  }
  const district = text(body.district, "District", 80);
  if (!district.ok) {
    sendError(res, 400, "VALIDATION_ERROR", district.error);
    return;
  }
  const upazila = text(body.upazila, "Upazila", 80);
  if (!upazila.ok) {
    sendError(res, 400, "VALIDATION_ERROR", upazila.error);
    return;
  }
  if (!isBloodGroup(body.bloodGroup)) {
    sendError(res, 400, "VALIDATION_ERROR", "Choose a valid blood group.");
    return;
  }

  let image: string | null = null;
  if (body.image !== undefined && body.image !== null) {
    if (typeof body.image !== "string" || !/^https?:\/\//.test(body.image)) {
      sendError(res, 400, "VALIDATION_ERROR", "Avatar must be an http(s) URL.");
      return;
    }
    image = body.image;
  }

  const user = await userService.updateProfile(viewer.id, {
    name: name.value,
    image,
    bloodGroup: body.bloodGroup,
    district: district.value,
    upazila: upazila.value,
  });
  if (!user) {
    sendError(res, 404, "NOT_FOUND", "User not found.");
    return;
  }

  res.json({ data: user });
};

const searchDonors = async (req: Request, res: Response) => {
  const { bloodGroup, district, upazila } = req.query;

  if (
    !isBloodGroup(bloodGroup) ||
    typeof district !== "string" ||
    district.trim().length === 0 ||
    typeof upazila !== "string" ||
    upazila.trim().length === 0
  ) {
    sendError(
      res,
      400,
      "VALIDATION_ERROR",
      "bloodGroup, district, and upazila are required."
    );
    return;
  }

  const donors = await userService.searchDonors({
    bloodGroup,
    district: district.trim(),
    upazila: upazila.trim(),
  });

  res.setHeader("Cache-Control", "no-store");
  // Role and status are internal; the public list shows contact details only.
  res.json({
    data: donors.map(({ role: _role, status: _status, ...donor }) => donor),
  });
};

export default {
  listUsers,
  changeRole,
  changeStatus,
  getMe,
  updateMe,
  searchDonors,
};
