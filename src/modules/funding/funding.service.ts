import { randomUUID } from "node:crypto";

import { ObjectId } from "mongodb";
// sslcommerz-lts ships no declaration file of its own; the ambient types live in
// src/types/sslcommerz-lts.d.ts.
// @ts-ignore -- TS7016: module has no declaration file
import SSLCommerzPayment from "sslcommerz-lts";

import type { Viewer } from "../../middleware/require-role.ts";
import fundingRepository from "./funding.repository.ts";

type SSLCommerzClient = InstanceType<typeof SSLCommerzPayment>;

const createSslCommerz = (): SSLCommerzClient | null => {
  const storeId = process.env.SSLCOMMERZ_STORE_ID;
  const storePassword = process.env.SSLCOMMERZ_STORE_PASS;
  if (!storeId || !storePassword) {
    return null;
  }

  return new SSLCommerzPayment(
    storeId,
    storePassword,
    process.env.SSLCOMMERZ_STORE_IS_LIVE === "true"
  );
};

export type InitFundingResult =
  | { status: "ready"; gatewayUrl: string }
  | { status: "misconfigured" }
  | { status: "provider_error" };

export type CompleteFundingResult =
  | { status: "succeeded" }
  | { status: "duplicate" }
  | { status: "invalid" };

/** Starts an SSLCommerz checkout for a fund of `amountMinor` BDT paisa. */
const initFunding = async (
  viewer: Viewer,
  amountMinor: number
): Promise<InitFundingResult> => {
  const serverHostUrl = process.env.SERVER_HOST_URL;
  const sslcz = createSslCommerz();
  if (!serverHostUrl || !sslcz) {
    console.error(
      "Funding init is not configured: SSLCommerz credentials or SERVER_HOST_URL missing"
    );
    return { status: "misconfigured" };
  }

  const funding = await fundingRepository.insert({
    _id: new ObjectId(),
    userId: viewer.id,
    userName: viewer.name,
    amountMinor,
    currency: "BDT",
    providerTransactionId: `fund_${randomUUID().replaceAll("-", "")}`,
    providerValidationId: null,
    status: "PENDING",
    createdAt: new Date(),
    paidAt: null,
  });

  try {
    const response = await sslcz.init({
      // The amount was validated by the controller and is never read again from the client.
      total_amount: Number((amountMinor / 100).toFixed(2)),
      currency: "BDT",
      tran_id: funding.providerTransactionId,
      success_url: `${serverHostUrl}/api/v1/fundings/success`,
      fail_url: `${serverHostUrl}/api/v1/fundings/failure`,
      cancel_url: `${serverHostUrl}/api/v1/fundings/failure`,
      ipn_url: `${serverHostUrl}/api/v1/fundings/ipn`,
      shipping_method: "NO",
      product_name: "Blood donation fund",
      product_category: "Donation",
      product_profile: "non-physical-goods",
      cus_name: viewer.name,
      cus_email: viewer.email,
      cus_add1: "Dhaka",
      cus_add2: "Dhaka",
      cus_city: "Dhaka",
      cus_state: "Dhaka",
      cus_postcode: "1000",
      cus_country: "Bangladesh",
      cus_phone: "01711111111",
      cus_fax: "01711111111",
    });

    const gatewayUrl = response?.GatewayPageURL;
    if (typeof gatewayUrl !== "string" || gatewayUrl.length === 0) {
      console.error("SSLCommerz init returned no gateway URL");
      return { status: "provider_error" };
    }

    return { status: "ready", gatewayUrl };
  } catch (error) {
    console.error("SSLCommerz init failed", error);
    return { status: "provider_error" };
  }
};

/**
 * Verifies a provider notification with SSLCommerz, then marks the matching
 * pending fund as succeeded. Duplicate notifications are no-ops.
 */
const completeFunding = async (
  notification: Record<string, unknown>
): Promise<CompleteFundingResult> => {
  const valId = notification.val_id;
  if (typeof valId !== "string" || valId.length === 0) {
    return { status: "invalid" };
  }

  const sslcz = createSslCommerz();
  if (!sslcz) {
    return { status: "invalid" };
  }

  let validation;
  try {
    validation = await sslcz.validate({ val_id: valId });
  } catch (error) {
    console.error("SSLCommerz fund validation failed", error);
    return { status: "invalid" };
  }

  if (validation?.status !== "VALID" && validation?.status !== "VALIDATED") {
    return { status: "invalid" };
  }

  const tranId =
    typeof validation.tran_id === "string"
      ? validation.tran_id
      : typeof notification.tran_id === "string"
        ? notification.tran_id
        : null;
  if (!tranId) {
    return { status: "invalid" };
  }

  const funding = await fundingRepository.findByTransactionId(tranId);
  if (!funding) {
    return { status: "invalid" };
  }
  if (funding.status === "SUCCEEDED") {
    return { status: "duplicate" };
  }

  const reportedAmount = Number(validation.amount);
  const reportedCurrency = validation.currency ?? validation.currency_type;
  if (
    !Number.isFinite(reportedAmount) ||
    Math.round(reportedAmount * 100) !== funding.amountMinor ||
    reportedCurrency !== "BDT"
  ) {
    return { status: "invalid" };
  }

  const updated = await fundingRepository.markSucceeded(funding._id, valId);
  return updated ? { status: "succeeded" } : { status: "duplicate" };
};

const listFundings = async (page: number, pageSize: number) => {
  const skip = (page - 1) * pageSize;
  const [fundings, totalItems] = await Promise.all([
    fundingRepository.findSucceededPage(skip, pageSize),
    fundingRepository.countSucceeded(),
  ]);

  return { fundings, totalItems };
};

export default {
  initFunding,
  completeFunding,
  listFundings,
};
