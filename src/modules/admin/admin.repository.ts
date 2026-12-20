import { donationCollection } from "../donation/donation.model.ts";
import { fundingCollection } from "../funding/funding.model.ts";
import { userCollection } from "../identity/user.model.ts";

export interface StatusRow {
  _id: string;
  count: number;
}

export interface DayRow {
  _id: string;
  count: number;
}

const countDonors = (): Promise<number> =>
  userCollection.countDocuments({ role: "DONOR" });

const countRequests = (): Promise<number> =>
  donationCollection.countDocuments({});

const getRequestStatusRows = (): Promise<StatusRow[]> =>
  donationCollection
    .aggregate<StatusRow>([{ $group: { _id: "$status", count: { $sum: 1 } } }])
    .toArray();

const getDailyRequestRows = (since: Date): Promise<DayRow[]> =>
  donationCollection
    .aggregate<DayRow>([
      { $match: { createdAt: { $gte: since } } },
      {
        $group: {
          _id: {
            $dateToString: {
              format: "%Y-%m-%d",
              date: "$createdAt",
              timezone: "Asia/Dhaka",
            },
          },
          count: { $sum: 1 },
        },
      },
    ])
    .toArray();

const getTotalFundingMinor = async (): Promise<number> => {
  const rows = await fundingCollection
    .aggregate<{ _id: null; total: number }>([
      { $match: { status: "SUCCEEDED" } },
      { $group: { _id: null, total: { $sum: "$amountMinor" } } },
    ])
    .toArray();

  return rows[0]?.total ?? 0;
};

export default {
  countDonors,
  countRequests,
  getRequestStatusRows,
  getDailyRequestRows,
  getTotalFundingMinor,
};
