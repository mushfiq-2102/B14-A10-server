import { ObjectId } from "mongodb";
import { db } from "../../config/db.ts";
import type { Role, UserStatus } from "../../lib/roles.ts";
import type { BloodGroup } from "../../lib/validation.ts";

// Subset of the Better Auth `user` collection this module reads and writes.
export interface UserDocument {
  _id: ObjectId;
  name: string;
  email: string;
  emailVerified: boolean;
  /** Avatar URL uploaded to imgBB. */
  image?: string | null;
  role: Role;
  status: UserStatus;
  bloodGroup: BloodGroup;
  district: string;
  upazila: string;
  createdAt: Date;
  updatedAt: Date;
}

export const userCollection = db.collection<UserDocument>("user");
