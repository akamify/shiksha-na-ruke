import { minimumDonationRupees } from "../../../../lib/donation-limits.mjs";
import {
  connection,
  saveDonationOrder,
} from "../../../../lib/payment-store.mjs";
import {
  createDonationOrder,
  PaymentError,
} from "../../../../lib/razorpay.mjs";
import {
  readPaymentRequest,
  paymentResponse,
  paymentFailure,
} from "../../../../lib/payment-request.mjs";

function isEmail(value) {
  return (
    typeof value === "string" &&
    value.length <= 254 &&
    /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+$/.test(
      value,
    )
  );
}

export const runtime = "nodejs";

async function getMinimum() {
  if (!process.env.MONGODB_URI?.trim()) return minimumDonationRupees(undefined);
  const { db } = await connection();
  const settings = await db
    .collection("siteSettings")
    .findOne(
      { key: "main" },
      { projection: { "value.minimumDonationRupees": 1 } },
    );
  return minimumDonationRupees(settings?.value?.minimumDonationRupees);
}

export async function GET() {
  try {
    return paymentResponse({ minimumDonationRupees: await getMinimum() });
  } catch (error) {
    return paymentFailure(error);
  }
}

export async function POST(request) {
  try {
    const { amount, donor } = await readPaymentRequest(request, "order");
    const name = typeof donor?.name === "string" ? donor.name.trim() : "";
    const email = typeof donor?.email === "string" ? donor.email.trim() : "";
    const phone =
      typeof donor?.phone === "string"
        ? donor.phone.trim().replace(/[\s().-]/g, "")
        : "";
    if (!name || name.length > 100 || /[\u0000-\u001f\u007f]/.test(name))
      throw new PaymentError("Please enter your name (up to 100 characters).");
    if (!isEmail(email))
      throw new PaymentError(
        "Please enter a valid email address for your receipt.",
      );
    if (
      donor.phone != null &&
      donor.phone !== "" &&
      !/^\+?\d{10,15}$/.test(phone)
    )
      throw new PaymentError(
        "Please enter a valid WhatsApp number or leave it blank.",
      );
    const order = await createDonationOrder(amount, await getMinimum());
    await saveDonationOrder(order, { name, email, phone });
    return paymentResponse(order);
  } catch (error) {
    return paymentFailure(error);
  }
}
