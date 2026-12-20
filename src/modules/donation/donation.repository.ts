import { ObjectId, type Filter } from "mongodb";

import {
  donationCollection,
  type DonationRequest,
  type DonationRequestInput,
  type DonationStatus,
  type DonorInfo,
} from "./donation.model.ts";

const insert = async (request: DonationRequest): Promise<DonationRequest> => {
  await donationCollection.insertOne(request);
  return request;
};

const findById = (requestId: ObjectId): Promise<DonationRequest | null> =>
  donationCollection.findOne({ _id: requestId });

/** Newest-first page of requests matching the caller's scoped filter. */
const findPage = (
  filter: Filter<DonationRequest>,
  skip: number,
  limit: number
): Promise<DonationRequest[]> =>
  donationCollection
    .find(filter)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .toArray();

const count = (filter: Filter<DonationRequest>): Promise<number> =>
  donationCollection.countDocuments(filter);

const findPending = (): Promise<DonationRequest[]> =>
  donationCollection
    .find({ status: "pending" })
    .sort({ donationDate: 1, donationTime: 1 })
    .toArray();

const update = (
  requestId: ObjectId,
  input: DonationRequestInput
): Promise<DonationRequest | null> =>
  donationCollection.findOneAndUpdate(
    { _id: requestId },
    { $set: { ...input, updatedAt: new Date() } },
    { returnDocument: "after" }
  );

/** Atomic pending -> inprogress transition that records the donor. */
const markInProgress = (
  requestId: ObjectId,
  donor: DonorInfo
): Promise<DonationRequest | null> =>
  donationCollection.findOneAndUpdate(
    { _id: requestId, status: "pending" },
    { $set: { status: "inprogress", donor, updatedAt: new Date() } },
    { returnDocument: "after" }
  );

/** Atomic inprogress -> done/canceled transition. */
const closeRequest = (
  requestId: ObjectId,
  status: Extract<DonationStatus, "done" | "canceled">
): Promise<DonationRequest | null> =>
  donationCollection.findOneAndUpdate(
    { _id: requestId, status: "inprogress" },
    { $set: { status, updatedAt: new Date() } },
    { returnDocument: "after" }
  );

const remove = async (requestId: ObjectId): Promise<boolean> => {
  const result = await donationCollection.deleteOne({ _id: requestId });
  return result.deletedCount === 1;
};

export default {
  insert,
  findById,
  findPage,
  count,
  findPending,
  update,
  markInProgress,
  closeRequest,
  remove,
};
