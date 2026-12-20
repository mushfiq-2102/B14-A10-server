import type { Request, Response } from "express";

import { sendError } from "../../lib/http-error.ts";
import {
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
  OBJECT_ID_PATTERN,
  TIME_PATTERN,
  isBloodGroup,
  isValidDate,
  parsePositiveInteger,
  text,
} from "../../lib/validation.ts";
import { viewerFrom } from "../../middleware/require-role.ts";
import { isDonationStatus, type DonationRequestInput } from "./donation.model.ts";
import { toPendingCard, toPublicRequest } from "./donation.presenter.ts";
import donationService, {
  type MutateRequestResult,
} from "./donation.service.ts";

const ALLOWED_FIELDS = new Set([
  "recipientName",
  "recipientDistrict",
  "recipientUpazila",
  "hospitalName",
  "fullAddress",
  "bloodGroup",
  "donationDate",
  "donationTime",
  "requestMessage",
]);

type ValidationResult =
  | { ok: true; value: DonationRequestInput }
  | { ok: false; message: string };

function validateBody(body: Record<string, unknown>): ValidationResult {
  // Requester, status, and donor are server-owned and rejected from the body.
  const unknownField = Object.keys(body).find(
    (field) => !ALLOWED_FIELDS.has(field)
  );
  if (unknownField) {
    return { ok: false, message: `Unknown field: ${unknownField}.` };
  }

  const recipientName = text(body.recipientName, "Recipient name", 80);
  if (!recipientName.ok) return { ok: false, message: recipientName.error };

  const recipientDistrict = text(body.recipientDistrict, "Recipient district", 80);
  if (!recipientDistrict.ok) return { ok: false, message: recipientDistrict.error };

  const recipientUpazila = text(body.recipientUpazila, "Recipient upazila", 80);
  if (!recipientUpazila.ok) return { ok: false, message: recipientUpazila.error };

  const hospitalName = text(body.hospitalName, "Hospital name", 120);
  if (!hospitalName.ok) return { ok: false, message: hospitalName.error };

  const fullAddress = text(body.fullAddress, "Full address", 200);
  if (!fullAddress.ok) return { ok: false, message: fullAddress.error };

  const requestMessage = text(body.requestMessage, "Request message", 1000);
  if (!requestMessage.ok) return { ok: false, message: requestMessage.error };

  if (!isBloodGroup(body.bloodGroup)) {
    return { ok: false, message: "Choose a valid blood group." };
  }
  if (!isValidDate(body.donationDate)) {
    return { ok: false, message: "Donation date must use YYYY-MM-DD." };
  }
  if (
    typeof body.donationTime !== "string" ||
    !TIME_PATTERN.test(body.donationTime)
  ) {
    return { ok: false, message: "Donation time must use HH:mm (24-hour)." };
  }

  return {
    ok: true,
    value: {
      recipientName: recipientName.value,
      recipientDistrict: recipientDistrict.value,
      recipientUpazila: recipientUpazila.value,
      hospitalName: hospitalName.value,
      fullAddress: fullAddress.value,
      bloodGroup: body.bloodGroup,
      donationDate: body.donationDate,
      donationTime: body.donationTime,
      requestMessage: requestMessage.value,
    },
  };
}

const requestIdFrom = (req: Request): string | null => {
  const requestId = req.params.requestId;
  return typeof requestId === "string" && OBJECT_ID_PATTERN.test(requestId)
    ? requestId
    : null;
};

const sendMutation = (res: Response, result: MutateRequestResult) => {
  switch (result.status) {
    case "updated":
      res.json({ request: toPublicRequest(result.request) });
      return;
    case "not_found":
      sendError(res, 404, "NOT_FOUND", "Donation request not found.");
      return;
    case "forbidden":
      sendError(
        res,
        403,
        "FORBIDDEN",
        "You do not have permission to change this donation request."
      );
      return;
    case "invalid_transition":
      sendError(
        res,
        409,
        "INVALID_STATUS_TRANSITION",
        "This donation request is not in a state that allows this change."
      );
      return;
  }
};

const createRequest = async (req: Request, res: Response) => {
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

  const validated = validateBody(body as Record<string, unknown>);
  if (!validated.ok) {
    sendError(res, 400, "VALIDATION_ERROR", validated.message);
    return;
  }

  const result = await donationService.createRequest(viewer, validated.value);
  if (result.status === "user_blocked") {
    sendError(
      res,
      403,
      "USER_BLOCKED",
      "Your account is blocked, so you cannot create donation requests."
    );
    return;
  }

  res.status(201).json({ request: toPublicRequest(result.request) });
};

const listRequests = async (req: Request, res: Response) => {
  const viewer = viewerFrom(res);
  if (!viewer) {
    sendError(res, 401, "UNAUTHENTICATED", "Authentication required.");
    return;
  }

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
    (statusValue !== undefined && !isDonationStatus(statusValue))
  ) {
    sendError(
      res,
      400,
      "VALIDATION_ERROR",
      `page must be a positive integer, pageSize between 1 and ${MAX_PAGE_SIZE}, and status one of pending, inprogress, done, canceled.`
    );
    return;
  }

  const result = await donationService.listRequests({
    viewer,
    page,
    pageSize,
    ...(statusValue ? { status: statusValue } : {}),
  });
  const totalPages = Math.ceil(result.totalItems / pageSize);

  res.setHeader("Cache-Control", "no-store");
  res.json({
    data: result.requests.map(toPublicRequest),
    pagination: {
      page,
      pageSize,
      totalItems: result.totalItems,
      totalPages,
      hasNext: page < totalPages,
    },
  });
};

const listPending = async (_req: Request, res: Response) => {
  const requests = await donationService.listPending();

  res.setHeader("Cache-Control", "no-store");
  res.json({ data: requests.map(toPendingCard) });
};

const getRequest = async (req: Request, res: Response) => {
  const requestId = requestIdFrom(req);
  if (!requestId) {
    sendError(res, 404, "NOT_FOUND", "Donation request not found.");
    return;
  }

  const result = await donationService.getRequest(requestId);
  if (result.status === "not_found") {
    sendError(res, 404, "NOT_FOUND", "Donation request not found.");
    return;
  }

  res.setHeader("Cache-Control", "no-store");
  res.json({ request: toPublicRequest(result.request) });
};

const updateRequest = async (req: Request, res: Response) => {
  const viewer = viewerFrom(res);
  const requestId = requestIdFrom(req);
  if (!viewer) {
    sendError(res, 401, "UNAUTHENTICATED", "Authentication required.");
    return;
  }
  if (!requestId) {
    sendError(res, 404, "NOT_FOUND", "Donation request not found.");
    return;
  }

  const body = req.body;
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    sendError(res, 400, "VALIDATION_ERROR", "Request body must be a JSON object.");
    return;
  }

  const validated = validateBody(body as Record<string, unknown>);
  if (!validated.ok) {
    sendError(res, 400, "VALIDATION_ERROR", validated.message);
    return;
  }

  sendMutation(
    res,
    await donationService.updateRequest(requestId, viewer, validated.value)
  );
};

const deleteRequest = async (req: Request, res: Response) => {
  const viewer = viewerFrom(res);
  const requestId = requestIdFrom(req);
  if (!viewer) {
    sendError(res, 401, "UNAUTHENTICATED", "Authentication required.");
    return;
  }
  if (!requestId) {
    sendError(res, 404, "NOT_FOUND", "Donation request not found.");
    return;
  }

  const result = await donationService.deleteRequest(requestId, viewer);
  if (result.status === "not_found") {
    sendError(res, 404, "NOT_FOUND", "Donation request not found.");
    return;
  }
  if (result.status === "forbidden") {
    sendError(
      res,
      403,
      "FORBIDDEN",
      "You do not have permission to delete this donation request."
    );
    return;
  }

  res.json({ deleted: true });
};

const changeStatus = async (req: Request, res: Response) => {
  const viewer = viewerFrom(res);
  const requestId = requestIdFrom(req);
  if (!viewer) {
    sendError(res, 401, "UNAUTHENTICATED", "Authentication required.");
    return;
  }
  if (!requestId) {
    sendError(res, 404, "NOT_FOUND", "Donation request not found.");
    return;
  }

  const status = req.body?.status;
  if (status !== "done" && status !== "canceled") {
    sendError(res, 400, "VALIDATION_ERROR", "Status must be done or canceled.");
    return;
  }

  sendMutation(res, await donationService.changeStatus(requestId, viewer, status));
};

const donate = async (req: Request, res: Response) => {
  const viewer = viewerFrom(res);
  const requestId = requestIdFrom(req);
  if (!viewer) {
    sendError(res, 401, "UNAUTHENTICATED", "Authentication required.");
    return;
  }
  if (!requestId) {
    sendError(res, 404, "NOT_FOUND", "Donation request not found.");
    return;
  }

  sendMutation(res, await donationService.donate(requestId, viewer));
};

export default {
  createRequest,
  listRequests,
  listPending,
  getRequest,
  updateRequest,
  deleteRequest,
  changeStatus,
  donate,
};
