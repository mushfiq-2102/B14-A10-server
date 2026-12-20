import { ObjectId } from "mongodb";

import { db } from "../../config/db.ts";

export type FundingStatus = "PENDING" | "SUCCEEDED";

export interface Funding {
  _id: ObjectId;
  /** Better Auth user id of the donor of the fund. */
  userId: string;
  userName: string;
  /** BDT in minor units (paisa). */
  amountMinor: number;
  currency: "BDT";
  /** Server-generated `tran_id` sent to SSLCommerz; correlates the callback. */
  providerTransactionId: string;
  providerValidationId: string | null;
  status: FundingStatus;
  createdAt: Date;
  paidAt: Date | null;
}

export const fundingCollection = db.collection<Funding>("fundings");
