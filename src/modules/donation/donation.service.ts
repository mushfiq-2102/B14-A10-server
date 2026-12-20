import { ObjectId, type Filter } from "mongodb";

import type { Viewer } from "../../middleware/require-role.ts";
import donationRepository from "./donation.repository.ts";
import type {
  DonationRequest,
  DonationRequestInput,
  DonationStatus,
} from "./donation.model.ts";

export type CreateRequestResult =
  | { status: "created"; request: DonationRequest }
  | { status: "user_blocked" };

export type RequestLookupResult =
  | { status: "found"; request: DonationRequest }
  | { status: "not_found" };

export type MutateRequestResult =
  | { status: "updated"; request: DonationRequest }
  | { status: "not_found" }
  | { status: "forbidden" }
  | { status: "invalid_transition" };

export interface ListRequestsQuery {
  viewer: Viewer;
  page: number;
  pageSize: number;
  status?: DonationStatus;
}

/** A donor owns their requests; an admin may manage every request. */
const canManage = (viewer: Viewer, request: DonationRequest): boolean =>
  viewer.role === "ADMIN" ||
  (viewer.role === "DONOR" && request.requesterId === viewer.id);

const loadRequest = async (requestId: string) => {
  if (!ObjectId.isValid(requestId)) {
    return null;
  }
  return donationRepository.findById(new ObjectId(requestId));
};

const createRequest = async (
  viewer: Viewer,
  input: DonationRequestInput
): Promise<CreateRequestResult> => {
  // Only an active user can create a donation request.
  if (viewer.status !== "active") {
    return { status: "user_blocked" };
  }

  const now = new Date();
  const request = await donationRepository.insert({
    _id: new ObjectId(),
    requesterId: viewer.id,
    requesterName: viewer.name,
    requesterEmail: viewer.email,
    ...input,
    status: "pending",
    donor: null,
    createdAt: now,
    updatedAt: now,
  });

  return { status: "created", request };
};

const listRequests = async (query: ListRequestsQuery) => {
  const filter: Filter<DonationRequest> = {};

  // Donors are always scoped to their own requests. Admins and volunteers see all.
  if (query.viewer.role === "DONOR") {
    filter.requesterId = query.viewer.id;
  }
  if (query.status) {
    filter.status = query.status;
  }

  const skip = (query.page - 1) * query.pageSize;
  const [requests, totalItems] = await Promise.all([
    donationRepository.findPage(filter, skip, query.pageSize),
    donationRepository.count(filter),
  ]);

  return { requests, totalItems };
};

const listPending = () => donationRepository.findPending();

const getRequest = async (requestId: string): Promise<RequestLookupResult> => {
  const request = await loadRequest(requestId);
  return request ? { status: "found", request } : { status: "not_found" };
};

const updateRequest = async (
  requestId: string,
  viewer: Viewer,
  input: DonationRequestInput
): Promise<MutateRequestResult> => {
  const existing = await loadRequest(requestId);
  if (!existing) {
    return { status: "not_found" };
  }
  if (!canManage(viewer, existing)) {
    return { status: "forbidden" };
  }

  const request = await donationRepository.update(existing._id, input);
  return request ? { status: "updated", request } : { status: "not_found" };
};

const deleteRequest = async (
  requestId: string,
  viewer: Viewer
): Promise<
  { status: "deleted" } | { status: "not_found" } | { status: "forbidden" }
> => {
  const existing = await loadRequest(requestId);
  if (!existing) {
    return { status: "not_found" };
  }
  if (!canManage(viewer, existing)) {
    return { status: "forbidden" };
  }

  await donationRepository.remove(existing._id);
  return { status: "deleted" };
};

/**
 * Admin and volunteer may update the status of any request; a donor only their
 * own. Only an inprogress request can become done or canceled.
 */
const changeStatus = async (
  requestId: string,
  viewer: Viewer,
  status: Extract<DonationStatus, "done" | "canceled">
): Promise<MutateRequestResult> => {
  const existing = await loadRequest(requestId);
  if (!existing) {
    return { status: "not_found" };
  }
  if (viewer.role === "DONOR" && existing.requesterId !== viewer.id) {
    return { status: "forbidden" };
  }

  const request = await donationRepository.closeRequest(existing._id, status);
  return request
    ? { status: "updated", request }
    : { status: "invalid_transition" };
};

/** A signed-in user confirms the donation: pending -> inprogress. */
const donate = async (
  requestId: string,
  viewer: Viewer
): Promise<MutateRequestResult> => {
  const existing = await loadRequest(requestId);
  if (!existing) {
    return { status: "not_found" };
  }

  const request = await donationRepository.markInProgress(existing._id, {
    id: viewer.id,
    name: viewer.name,
    email: viewer.email,
  });
  return request
    ? { status: "updated", request }
    : { status: "invalid_transition" };
};

export default {
  createRequest,
  listRequests,
  listPending,
  getRequest,
  updateRequest,
  deleteRequest,
  changeStatus,
  donate,
};
