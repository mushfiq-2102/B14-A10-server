import { DONATION_STATUSES, type DonationStatus } from "../donation/donation.model.ts";
import adminRepository from "./admin.repository.ts";

const CHART_DAYS = 7;

export interface AdminDashboardSummary {
  generatedAt: string;
  totalDonors: number;
  totalRequests: number;
  totalFunding: { amountMinor: number; currency: "BDT" };
  requestsByStatus: Record<DonationStatus, number>;
  requestsPerDay: { date: string; count: number }[];
}

const dhakaDay = (date: Date): string =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);

/** Read-only overview shared by Admin and Volunteer. */
const getDashboardSummary = async (): Promise<AdminDashboardSummary> => {
  const now = new Date();
  const since = new Date(now.getTime() - CHART_DAYS * 24 * 60 * 60 * 1000);

  const [donors, requests, statusRows, dayRows, fundingMinor] =
    await Promise.all([
      adminRepository.countDonors(),
      adminRepository.countRequests(),
      adminRepository.getRequestStatusRows(),
      adminRepository.getDailyRequestRows(since),
      adminRepository.getTotalFundingMinor(),
    ]);

  const requestsByStatus = Object.fromEntries(
    DONATION_STATUSES.map((status) => [status, 0])
  ) as Record<DonationStatus, number>;
  for (const row of statusRows) {
    if (row._id in requestsByStatus) {
      requestsByStatus[row._id as DonationStatus] = row.count;
    }
  }

  const countsByDay = new Map(dayRows.map((row) => [row._id, row.count]));
  const requestsPerDay = Array.from({ length: CHART_DAYS }, (_, index) => {
    const date = dhakaDay(
      new Date(now.getTime() - (CHART_DAYS - 1 - index) * 24 * 60 * 60 * 1000)
    );
    return { date, count: countsByDay.get(date) ?? 0 };
  });

  return {
    generatedAt: now.toISOString(),
    totalDonors: donors,
    totalRequests: requests,
    totalFunding: { amountMinor: fundingMinor, currency: "BDT" },
    requestsByStatus,
    requestsPerDay,
  };
};

export default { getDashboardSummary };
