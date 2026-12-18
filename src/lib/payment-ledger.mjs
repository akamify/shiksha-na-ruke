import { paymentSources } from "./payment-sources.mjs";
class PaymentError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}
const indexedClients = new WeakMap();
export async function ensurePaymentIndexes(db, sourceId) {
  const source = paymentSources(sourceId)[0];
  let indexes = indexedClients.get(db.client);
  if (!indexes) {
    indexes = new Map();
    indexedClients.set(db.client, indexes);
  }
  const key = `${db.databaseName}:${sourceId}`;
  if (!indexes.has(key))
    indexes.set(
      key,
      (async () => {
        for (const [kind, field] of [
          ["orders", "orderId"],
          ["payments", "paymentId"],
          ["receipts", "paymentId"],
          ["receipts", "number"],
        ]) {
          await db
            .collection(source[kind])
            .createIndex({ [field]: 1 }, { unique: true, sparse: true });
        }
        await db
          .collection("receiptEmails")
          .createIndex({ status: 1, mode: 1, nextAttemptAt: 1 });
        await db
          .collection(source.orders)
          .createIndex({ mode: 1, status: 1, createdAt: -1 });
        await db
          .collection(source.payments)
          .createIndex({ mode: 1, providerCreatedAt: -1 });
        await db
          .collection(source.receipts)
          .createIndex({ mode: 1, capturedAt: -1 });
      })().catch((error) => {
        indexes.delete(key);
        throw error;
      }),
    );
  return indexes.get(key);
}
/** @param {any} db @param {string} sourceId @param {any} order @param {string} mode @param {string} [cause] @param {string|null} [campaignSlug] */
export async function recordOrder(
  db,
  sourceId,
  order,
  mode,
  cause,
  campaignSlug = null,
  donor = null,
) {
  if (!["live", "test"].includes(mode))
    throw new PaymentError("Payments are not configured.", 503);
  await ensurePaymentIndexes(db, sourceId);
  const source = paymentSources(sourceId)[0];
  await db.collection(source.orders).updateOne(
    { orderId: order.orderId },
    {
      $setOnInsert: {
        orderId: order.orderId,
        amount: order.amount,
        currency: order.currency,
        source: source.id,
        cause: cause || source.label,
        campaignSlug,
        ...(donor && { donor }),
        mode,
        status: "created",
        createdAt: new Date(),
      },
    },
    { upsert: true },
  );
}
function financialYear(date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(date);
  const year = Number(parts.find((p) => p.type === "year").value);
  const month = Number(parts.find((p) => p.type === "month").value);
  const start = month < 4 ? year - 1 : year;
  return `${start}-${String(start + 1).slice(-2)}`;
}
async function issueReceipt(payment, issuer, session, db, source) {
  const receipts = db.collection(source.receipts);
  if (await receipts.findOne({ paymentId: payment.paymentId }, { session }))
    return;
  const year = financialYear(payment.capturedAt);
  const counter = await db
    .collection("counters")
    .findOneAndUpdate(
      { _id: `receipt:${payment.mode}:${year}` },
      { $inc: { value: 1 } },
      { upsert: true, returnDocument: "after", session },
    );
  await receipts.insertOne(
    {
      source: source.id,
      paymentId: payment.paymentId,
      orderId: payment.orderId,
      number: `ABGSS/${year}/${String(counter.value).padStart(6, "0")}${payment.mode === "test" ? "/TEST" : ""}`,
      mode: payment.mode,
      amount: payment.amount,
      currency: "INR",
      cause: payment.cause,
      capturedAt: payment.capturedAt,
      donor: {
        name: payment.donor?.name || "Donor",
        email: payment.donor?.email || "",
        phone: payment.donor?.phone || "",
      },
      issuer: {
        name: issuer.name,
        address: issuer.receiptAddress,
        email: issuer.receiptEmail,
        phone: issuer.phone,
        logo: issuer.logo,
      },
      createdAt: new Date(),
    },
    { session },
  );
  const template = await db
    .collection("emailTemplates")
    .findOne({ _id: "receipt" }, { session });
  const email = payment.donor?.email || "";
  const validEmail =
    typeof email === "string" &&
    email.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  await db.collection("receiptEmails").updateOne(
    { _id: `${source.id}:${payment.paymentId}` },
    {
      $setOnInsert: {
        source: source.id,
        paymentId: payment.paymentId,
        orderId: payment.orderId,
        mode: payment.mode,
        recipient: email,
        status: !validEmail
          ? "missing_email"
          : template?.value?.enabled
            ? "pending"
            : "disabled",
        manual: false,
        attempts: 0,
        nextAttemptAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    },
    { upsert: true, session },
  );
}
/** @param {{db:any,client:any,sourceId:string,orderId:string,paymentId?:string,eventTime?:number,provider:Function,mode:string,issuer:any}} input */
export async function reconcilePayment({
  db,
  client,
  sourceId,
  orderId,
  paymentId = undefined,
  eventTime = undefined,
  provider,
  mode,
  issuer,
}) {
  const source = paymentSources(sourceId)[0];
  await ensurePaymentIndexes(db, sourceId);
  const orders = db.collection(source.orders);
  const local = await orders.findOne({ orderId });
  if (!local)
    throw new PaymentError(
      "This order is outside the tracked website donation records.",
      404,
    );
  if (local.mode !== mode)
    throw new PaymentError(
      "Switch to the matching payment mode before refreshing this record.",
      409,
    );
  const remote = await provider(`orders/${orderId}`);
  if (
    remote?.id !== orderId ||
    remote.notes?.campaign !== source.marker ||
    remote.amount !== local.amount ||
    remote.currency !== "INR"
  )
    throw new PaymentError(
      "Payment order does not match the website record.",
      409,
    );
  const attempts = paymentId
    ? [await provider(`payments/${paymentId}`)]
    : (await provider(`orders/${orderId}/payments`)).items || [];
  for (const payment of attempts) {
    if (
      !payment ||
      !/^pay_[A-Za-z0-9]+$/.test(payment.id) ||
      (paymentId && payment.id !== paymentId) ||
      payment.order_id !== orderId ||
      payment.amount !== local.amount ||
      payment.currency !== "INR"
    )
      throw new PaymentError(
        "Payment details do not match this donation.",
        409,
      );
    const captured =
      ["captured", "refunded"].includes(payment.status) &&
      remote.status === "paid" &&
      remote.amount_paid === local.amount;
    const refundItems = [];
    if (payment.amount_refunded > 0) {
      for (let skip = 0; ; skip += 100) {
        const page =
          (
            await provider(
              `payments/${payment.id}/refunds?count=100&skip=${skip}`,
            )
          ).items || [];
        refundItems.push(...page);
        if (page.length < 100) break;
      }
    }
    const refunds = refundItems
      .filter((r) => r.status === "processed")
      .map((r) => ({
        id: r.id,
        amount: r.amount,
        date: new Date(r.created_at * 1000),
      }));
    if (
      refunds.reduce((sum, r) => sum + r.amount, 0) !==
      (payment.amount_refunded || 0)
    )
      throw new PaymentError(
        "Refund reconciliation is incomplete. Please refresh again.",
        503,
      );
    const status =
      payment.status === "refunded"
        ? "refunded"
        : captured && payment.amount_refunded > 0
          ? "partially_refunded"
          : captured
            ? "captured"
            : payment.status === "failed"
              ? "failed"
              : "pending";
    const session = client.startSession();
    try {
      await session.withTransaction(async () => {
        const payments = db.collection(source.payments);
        const previous = await payments.findOne(
          { paymentId: payment.id },
          { session },
        );
        const capturedAt =
          previous?.capturedAt ||
          (captured
            ? new Date((eventTime || Math.floor(Date.now() / 1000)) * 1000)
            : null);
        const value = {
          source: source.id,
          paymentId: payment.id,
          orderId,
          amount: payment.amount,
          currency: "INR",
          cause: local.cause,
          campaignSlug: local.campaignSlug,
          mode: local.mode,
          status,
          method: payment.method || "",
          donor: local.donor || {
            name: payment.notes?.donor_name || "",
            email: payment.email || "",
            phone: payment.contact || "",
          },
          capturedAt,
          refunds,
          refundedAmount: payment.amount_refunded || 0,
          providerCreatedAt: new Date(payment.created_at * 1000),
          updatedAt: new Date(),
        };
        await payments.updateOne(
          { paymentId: payment.id },
          { $set: value, $setOnInsert: { createdAt: new Date() } },
          { upsert: true, session },
        );
        if (captured) await issueReceipt(value, issuer, session, db, source);
        await orders.updateOne(
          { orderId },
          { $set: { status: remote.status, updatedAt: new Date() } },
          { session },
        );
      });
    } finally {
      await session.endSession();
    }
  }
  return attempts.length;
}
