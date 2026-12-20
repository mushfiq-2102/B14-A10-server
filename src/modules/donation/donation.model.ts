import { ObjectId } from "mongodb";

import { db } from "../../config/db.ts";
import type { BloodGroup } from "../../lib/validation.ts";

export const DONATION_STATUSES = [
  "pending",
  "inprogress",
  "done",
  "canceled",
] as const;

export type DonationStatus = (typeof DONATION_STATUSES)[number];

export const isDonationStatus = (value: unknown): value is DonationStatus =>
  typeof value === "string" &&
  (DONATION_STATUSES as readonly string[]).includes(value);

export interface DonorInfo {
  id: string;
  name: string;
  email: string;
}

export interface DonationRequest {
  _id: ObjectId;
  /** Better Auth user id of the requester, taken from the session. */
  requesterId: string;
  requesterName: string;
  requesterEmail: string;
  recipientName: string;
  recipientDistrict: string;
  recipientUpazila: string;
  hospitalName: string;
  fullAddress: string;
  bloodGroup: BloodGroup;
  /** YYYY-MM-DD */
  donationDate: string;
  /** HH:mm */
  donationTime: string;
  requestMessage: string;
  status: DonationStatus;
  /** Set when a donor confirms the donation (status becomes inprogress). */
  donor: DonorInfo | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Fields a requester supplies when creating or editing a request. */
export type DonationRequestInput = Pick<
  DonationRequest,
  | "recipientName"
  | "recipientDistrict"
  | "recipientUpazila"
  | "hospitalName"
  | "fullAddress"
  | "bloodGroup"
  | "donationDate"
  | "donationTime"
  | "requestMessage"
>;

export const donationCollection = db.collection<DonationRequest>(
  "donationRequests"
);
