import { ObjectId, type Filter } from "mongodb";

import type { Role, UserStatus } from "../../lib/roles.ts";
import { userCollection, type UserDocument } from "./user.model.ts";

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  image: string | null;
  role: Role;
  status: UserStatus;
  bloodGroup: string;
  district: string;
  upazila: string;
}

export interface ProfileUpdate {
  name: string;
  image: string | null;
  bloodGroup: UserDocument["bloodGroup"];
  district: string;
  upazila: string;
}

const projection = {
  name: 1,
  email: 1,
  image: 1,
  role: 1,
  status: 1,
  bloodGroup: 1,
  district: 1,
  upazila: 1,
} as const;

function toPublicUser(document: UserDocument): PublicUser {
  return {
    id: document._id.toHexString(),
    name: document.name,
    email: document.email,
    image: document.image ?? null,
    role: document.role,
    status: document.status ?? "active",
    bloodGroup: document.bloodGroup,
    district: document.district,
    upazila: document.upazila,
  };
}

const findById = async (userId: string): Promise<PublicUser | null> => {
  if (!ObjectId.isValid(userId)) {
    return null;
  }

  const document = await userCollection.findOne(
    { _id: new ObjectId(userId) },
    { projection }
  );
  return document ? toPublicUser(document) : null;
};

const findPage = async (
  filter: Filter<UserDocument>,
  skip: number,
  limit: number
): Promise<PublicUser[]> => {
  const documents = await userCollection
    .find(filter, { projection })
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .toArray();

  return documents.map(toPublicUser);
};

const count = (filter: Filter<UserDocument>): Promise<number> =>
  userCollection.countDocuments(filter);

const updateFields = async (
  userId: string,
  set: Partial<UserDocument>
): Promise<PublicUser | null> => {
  if (!ObjectId.isValid(userId)) {
    return null;
  }

  const document = await userCollection.findOneAndUpdate(
    { _id: new ObjectId(userId) },
    { $set: { ...set, updatedAt: new Date() } },
    { returnDocument: "after", projection }
  );

  return document ? toPublicUser(document) : null;
};

export default {
  findById,
  findPage,
  count,
  updateRole: (userId: string, role: Role) => updateFields(userId, { role }),
  updateStatus: (userId: string, status: UserStatus) =>
    updateFields(userId, { status }),
  updateProfile: (userId: string, input: ProfileUpdate) =>
    updateFields(userId, input),
};
