import type { DonationRequest } from "./donation.model.ts";

/** Maps a persisted donation request to the public API shape. */
export function toPublicRequest(request: DonationRequest) {
  return {
    id: request._id.toHexString(),
    requesterId: request.requesterId,
    requesterName: request.requesterName,
    requesterEmail: request.requesterEmail,
    recipientName: request.recipientName,
    recipientDistrict: request.recipientDistrict,
    recipientUpazila: request.recipientUpazila,
    hospitalName: request.hospitalName,
    fullAddress: request.fullAddress,
    bloodGroup: request.bloodGroup,
    donationDate: request.donationDate,
    donationTime: request.donationTime,
    requestMessage: request.requestMessage,
    status: request.status,
    donor: request.donor,
    createdAt: request.createdAt.toISOString(),
    updatedAt: request.updatedAt.toISOString(),
  };
}

/** Pending requests are public, so only the card fields are exposed. */
export function toPendingCard(request: DonationRequest) {
  return {
    id: request._id.toHexString(),
    recipientName: request.recipientName,
    recipientDistrict: request.recipientDistrict,
    recipientUpazila: request.recipientUpazila,
    bloodGroup: request.bloodGroup,
    donationDate: request.donationDate,
    donationTime: request.donationTime,
  };
}
