import type { Filter } from "mongodb";

import type { Role, UserStatus } from "../../lib/roles.ts";
import userRepository, {
  type ProfileUpdate,
  type PublicUser,
} from "./user.repository.ts";
import type { UserDocument } from "./user.model.ts";

export interface ListUsersQuery {
  page: number;
  pageSize: number;
  status?: UserStatus;
}

export interface DonorSearch {
  bloodGroup: string;
  district: string;
  upazila: string;
}

const MAX_DONOR_RESULTS = 100;

const listUsers = async (
  query: ListUsersQuery
): Promise<{ users: PublicUser[]; totalItems: number }> => {
  const filter: Filter<UserDocument> = {};
  if (query.status === "blocked") {
    filter.status = "blocked";
  } else if (query.status === "active") {
    // Accounts created before the status field existed count as active.
    filter.status = { $ne: "blocked" };
  }

  const skip = (query.page - 1) * query.pageSize;
  const [users, totalItems] = await Promise.all([
    userRepository.findPage(filter, skip, query.pageSize),
    userRepository.count(filter),
  ]);

  return { users, totalItems };
};

const changeRole = (userId: string, role: Role) =>
  userRepository.updateRole(userId, role);

const changeStatus = (userId: string, status: UserStatus) =>
  userRepository.updateStatus(userId, status);

const getProfile = (userId: string) => userRepository.findById(userId);

const updateProfile = (userId: string, input: ProfileUpdate) =>
  userRepository.updateProfile(userId, input);

/** Public donor search: active accounts that match the blood group and area. */
const searchDonors = (search: DonorSearch): Promise<PublicUser[]> =>
  userRepository.findPage(
    {
      status: { $ne: "blocked" },
      bloodGroup: search.bloodGroup as UserDocument["bloodGroup"],
      district: search.district,
      upazila: search.upazila,
    },
    0,
    MAX_DONOR_RESULTS
  );

export default {
  listUsers,
  changeRole,
  changeStatus,
  getProfile,
  updateProfile,
  searchDonors,
};
