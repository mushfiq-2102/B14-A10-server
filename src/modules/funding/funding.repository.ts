import type { ObjectId } from "mongodb";

import { fundingCollection, type Funding } from "./funding.model.ts";

const insert = async (funding: Funding): Promise<Funding> => {
  await fundingCollection.insertOne(funding);
  return funding;
};

const findByTransactionId = (
  providerTransactionId: string
): Promise<Funding | null> => fundingCollection.findOne({ providerTransactionId });

/** Atomic PENDING -> SUCCEEDED transition, so a repeated callback is a no-op. */
const markSucceeded = (
  fundingId: ObjectId,
  providerValidationId: string
): Promise<Funding | null> =>
  fundingCollection.findOneAndUpdate(
    { _id: fundingId, status: "PENDING" },
    {
      $set: {
        status: "SUCCEEDED",
        providerValidationId,
        paidAt: new Date(),
      },
    },
    { returnDocument: "after" }
  );

const findSucceededPage = (skip: number, limit: number): Promise<Funding[]> =>
  fundingCollection
    .find({ status: "SUCCEEDED" })
    .sort({ paidAt: -1 })
    .skip(skip)
    .limit(limit)
    .toArray();

const countSucceeded = (): Promise<number> =>
  fundingCollection.countDocuments({ status: "SUCCEEDED" });

export default {
  insert,
  findByTransactionId,
  markSucceeded,
  findSucceededPage,
  countSucceeded,
};
