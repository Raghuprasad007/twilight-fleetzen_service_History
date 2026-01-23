// Trip-related enums and validation utilities

export const TRIP_CANCELLATION_REASONS = [
  "CANCELLED_BY_INTRCITY",
  "CANCELLED_BY_TWILIGHT_FOR_MAINTENANCE",
  "CANCELLED_BY_TWILIGHT_FOR_PERSONAL_USE"
] as const;

export type TripCancellationReason = typeof TRIP_CANCELLATION_REASONS[number];

export function isValidTripCancellationReason(
  reason: any
): reason is TripCancellationReason {
  return TRIP_CANCELLATION_REASONS.includes(reason);
} 