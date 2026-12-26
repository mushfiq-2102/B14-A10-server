import { DONATION_STATUSES, type DonationStatus } from "../donation/donation.model.ts";
import adminRepository from "./admin.repository.ts";

const DAY_MS = 24 * 60 * 60 * 1000;
// Bangladesh has no daylight saving, so a fixed +6h offset is exact.
const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;

const DAILY_POINTS = 7;
const WEEKLY_POINTS = 8;
const MONTHLY_POINTS = 6;

export interface TimePoint {
  label: string;
  count: number;
}

export interface AdminDashboardSummary {
  generatedAt: string;
  totalDonors: number;
  totalRequests: number;
  totalFunding: { amountMinor: number; currency: "BDT" };
  requestsByStatus: Record<DonationStatus, number>;
  /** Donation requests created per day, week (starting Monday), and month. */
  requestsOverTime: {
    daily: TimePoint[];
    weekly: TimePoint[];
    monthly: TimePoint[];
  };
}

const pad = (value: number) => String(value).padStart(2, "0");

// The helpers below take a "Dhaka-shifted" date: its UTC fields read as Dhaka
// local time.
const dayKey = (shifted: Date) =>
  `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(
    shifted.getUTCDate()
  )}`;

const startOfDay = (shifted: Date) =>
  Date.UTC(
    shifted.getUTCFullYear(),
    shifted.getUTCMonth(),
    shifted.getUTCDate()
  );

/** Read-only overview shared by Admin and Volunteer. */
const getDashboardSummary = async (): Promise<AdminDashboardSummary> => {
  const now = new Date();
  const todayShifted = new Date(now.getTime() + DHAKA_OFFSET_MS);
  const todayStart = startOfDay(todayShifted);

  // Monday of the current week, then the first day of the earliest month shown.
  const mondayOffset = (todayShifted.getUTCDay() + 6) % 7;
  const currentWeekStart = todayStart - mondayOffset * DAY_MS;
  const firstWeekStart = currentWeekStart - (WEEKLY_POINTS - 1) * 7 * DAY_MS;
  const firstMonthStart = Date.UTC(
    todayShifted.getUTCFullYear(),
    todayShifted.getUTCMonth() - (MONTHLY_POINTS - 1),
    1
  );

  const earliestShifted = Math.min(firstWeekStart, firstMonthStart);
  const since = new Date(earliestShifted - DHAKA_OFFSET_MS);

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
  const countOn = (dayStartMs: number) =>
    countsByDay.get(dayKey(new Date(dayStartMs))) ?? 0;

  const daily: TimePoint[] = Array.from({ length: DAILY_POINTS }, (_, index) => {
    const dayStart = todayStart - (DAILY_POINTS - 1 - index) * DAY_MS;
    return { label: dayKey(new Date(dayStart)), count: countOn(dayStart) };
  });

  const weekly: TimePoint[] = Array.from({ length: WEEKLY_POINTS }, (_, index) => {
    const weekStart = currentWeekStart - (WEEKLY_POINTS - 1 - index) * 7 * DAY_MS;
    let count = 0;
    for (let day = 0; day < 7; day += 1) {
      count += countOn(weekStart + day * DAY_MS);
    }
    return { label: dayKey(new Date(weekStart)), count };
  });

  const monthly: TimePoint[] = Array.from({ length: MONTHLY_POINTS }, (_, index) => {
    const monthStart = new Date(
      Date.UTC(
        todayShifted.getUTCFullYear(),
        todayShifted.getUTCMonth() - (MONTHLY_POINTS - 1 - index),
        1
      )
    );
    const prefix = `${monthStart.getUTCFullYear()}-${pad(monthStart.getUTCMonth() + 1)}`;
    let count = 0;
    for (const [key, value] of countsByDay) {
      if (key.startsWith(prefix)) count += value;
    }
    return { label: prefix, count };
  });

  return {
    generatedAt: now.toISOString(),
    totalDonors: donors,
    totalRequests: requests,
    totalFunding: { amountMinor: fundingMinor, currency: "BDT" },
    requestsByStatus,
    requestsOverTime: { daily, weekly, monthly },
  };
};

export default { getDashboardSummary };
