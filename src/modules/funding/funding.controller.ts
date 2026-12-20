import type { Request, Response } from "express";

import { sendError } from "../../lib/http-error.ts";
import {
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
  parsePositiveInteger,
} from "../../lib/validation.ts";
import { viewerFrom } from "../../middleware/require-role.ts";
import type { Funding } from "./funding.model.ts";
import fundingService from "./funding.service.ts";

const MIN_AMOUNT_MINOR = 1_00;
const MAX_AMOUNT_MINOR = 500_000_00;

const clientBaseUrl = () =>
  process.env.CLIENT_HOST_URL ?? "http://localhost:3000";

const toPublicFunding = (funding: Funding) => ({
  id: funding._id.toHexString(),
  userName: funding.userName,
  amount: { amountMinor: funding.amountMinor, currency: funding.currency },
  paidAt: funding.paidAt?.toISOString() ?? funding.createdAt.toISOString(),
});

const listFundings = async (req: Request, res: Response) => {
  const page = parsePositiveInteger(req.query.page, 1);
  const pageSize = parsePositiveInteger(
    req.query.pageSize,
    DEFAULT_PAGE_SIZE,
    MAX_PAGE_SIZE
  );

  if (page === null || pageSize === null) {
    sendError(
      res,
      400,
      "VALIDATION_ERROR",
      `page must be a positive integer and pageSize must be between 1 and ${MAX_PAGE_SIZE}.`
    );
    return;
  }

  const result = await fundingService.listFundings(page, pageSize);
  const totalPages = Math.ceil(result.totalItems / pageSize);

  res.setHeader("Cache-Control", "no-store");
  res.json({
    data: result.fundings.map(toPublicFunding),
    pagination: {
      page,
      pageSize,
      totalItems: result.totalItems,
      totalPages,
      hasNext: page < totalPages,
    },
  });
};

const initFunding = async (req: Request, res: Response) => {
  const viewer = viewerFrom(res);
  if (!viewer) {
    sendError(res, 401, "UNAUTHENTICATED", "Authentication required.");
    return;
  }

  const amount = req.body?.amount;
  const amountMinor =
    typeof amount === "number" && Number.isFinite(amount)
      ? Math.round(amount * 100)
      : null;

  if (
    amountMinor === null ||
    amountMinor < MIN_AMOUNT_MINOR ||
    amountMinor > MAX_AMOUNT_MINOR
  ) {
    sendError(
      res,
      400,
      "VALIDATION_ERROR",
      "Amount must be between 1 and 500000 BDT."
    );
    return;
  }

  const result = await fundingService.initFunding(viewer, amountMinor);

  switch (result.status) {
    case "ready":
      res.send({ success: true, url: result.gatewayUrl });
      return;
    case "misconfigured":
      sendError(
        res,
        503,
        "PAYMENT_UNAVAILABLE",
        "Payments are temporarily unavailable. Please try again later."
      );
      return;
    case "provider_error":
      sendError(
        res,
        502,
        "UPSTREAM_ERROR",
        "The payment provider is unavailable. Please try again."
      );
      return;
  }
};

// Provider notifications. The success handler verifies the payment before
// redirecting the browser back to the funding page.
const completeFunding = async (req: Request, res: Response) => {
  const body =
    typeof req.body === "object" && req.body !== null && !Array.isArray(req.body)
      ? (req.body as Record<string, unknown>)
      : {};

  const result = await fundingService.completeFunding(body);
  const outcome =
    result.status === "succeeded" || result.status === "duplicate"
      ? "success"
      : "failed";

  res.redirect(303, `${clientBaseUrl()}/funding?payment=${outcome}`);
};

// Server-to-server IPN: verify and record the payment, then just acknowledge.
const acknowledgeIpn = async (req: Request, res: Response) => {
  const body =
    typeof req.body === "object" && req.body !== null && !Array.isArray(req.body)
      ? (req.body as Record<string, unknown>)
      : {};

  await fundingService.completeFunding(body);
  res.status(200).json({ received: true });
};

const failFunding = (_req: Request, res: Response) => {
  res.redirect(303, `${clientBaseUrl()}/funding?payment=failed`);
};

export default {
  listFundings,
  initFunding,
  completeFunding,
  acknowledgeIpn,
  failFunding,
};
