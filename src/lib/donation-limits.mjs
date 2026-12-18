export const DEFAULT_MIN_DONATION_RUPEES = 50;
export const MAX_DONATION_RUPEES = 100_000;

export function minimumDonationRupees(value) {
  return Number.isInteger(value) && value >= 1 && value <= MAX_DONATION_RUPEES
    ? value
    : DEFAULT_MIN_DONATION_RUPEES;
}
