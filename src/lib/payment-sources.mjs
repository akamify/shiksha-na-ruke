// Identical in the three independently deployed applications.
export const PAYMENT_SOURCES = Object.freeze(
  [
    {
      id: "main",
      label: "Main Website",
      marker: "abgss-main",
      orders: "donationOrders",
      payments: "payments",
      receipts: "receipts",
    },
    {
      id: "neki-ki-deewar",
      label: "Neki Ki Deewar",
      marker: "neki-ki-deewar",
      orders: "nekiKiDeewarOrders",
      payments: "nekiKiDeewarPayments",
      receipts: "nekiKiDeewarReceipts",
    },
    {
      id: "shiksha-na-ruke",
      label: "Shiksha Na Ruke",
      marker: "shiksha-na-ruke",
      orders: "shikshaNaRukeOrders",
      payments: "shikshaNaRukePayments",
      receipts: "shikshaNaRukeReceipts",
    },
  ].map((source) => Object.freeze(source)),
);
export function paymentSources(id = "all") {
  const selected =
    id === "all" ? PAYMENT_SOURCES : PAYMENT_SOURCES.filter((s) => s.id === id);
  if (!selected.length)
    throw Object.assign(new Error("Choose a valid payment source."), {
      status: 400,
    });
  return selected;
}
export async function findPaymentSource(db, kind, filter, source = "all") {
  for (const item of paymentSources(source)) {
    const record = await db.collection(item[kind]).findOne(filter);
    if (record) return { source: item, record };
  }
  return null;
}
export function sourcePipeline(kind, filter, source = "all") {
  return paymentSources(source).flatMap((s, index) => {
    const pipeline = [{ $match: filter }, { $set: { source: s.id } }];
    return index ? [{ $unionWith: { coll: s[kind], pipeline } }] : pipeline;
  });
}
