import type { PaymentRow } from "../shared/admin";
import { demoId } from "./demo";

// Test submissions live in this browser, separate from accounts and authentication.
type Review = { id: string; row: PaymentRow; file: Blob; approvedAt?: string };
// Earlier demo checkouts stopped after payment verification.
function currentReview(review: Review) {
  if (
    review.row.application.status === "TEST_PAYMENT_COMPLETE" &&
    review.row.payments[0]?.proof?.verifiedAt
  )
    review.row.application.status = "PAID_PENDING_APPROVAL";
  return review;
}
function open() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("udyamseva-demo-reviews", 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore("screenshots", { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
export async function readReview(id: string): Promise<Review | undefined> {
  const db = await open();
  try {
    return await new Promise<Review | undefined>((resolve, reject) => {
      const req = db
        .transaction("screenshots")
        .objectStore("screenshots")
        .get(id);
      req.onsuccess = () => resolve(req.result && currentReview(req.result));
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}
export async function reviews(): Promise<Review[]> {
  const db = await open();
  try {
    return await new Promise<Review[]>((resolve, reject) => {
      const req = db
        .transaction("screenshots")
        .objectStore("screenshots")
        .getAll();
      req.onsuccess = () => resolve(req.result.map(currentReview));
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}
async function update(id: string, change: (old: Review | undefined) => Review) {
  const db = await open();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("screenshots", "readwrite");
      const store = tx.objectStore("screenshots");
      const req = store.get(id);
      req.onsuccess = () => {
        try {
          store.put(change(req.result && currentReview(req.result)));
        } catch (error) {
          tx.abort();
          reject(error);
        }
      };
      tx.oncomplete = () => resolve();
      tx.onabort = () =>
        reject(tx.error || new Error("Screenshot could not be saved."));
    });
  } finally {
    db.close();
  }
}
export async function submitDemoProof(
  application: any,
  file: File,
  previousId: string,
) {
  const payment = application.paymentOrder.payments[0];
  const now = new Date().toISOString();
  await update(payment.id, (old) => {
    const previous = old?.row.payments[0].proof;
    if (previous?.verifiedAt || (previous?.id ?? "") !== previousId)
      throw Error("Payment changed. Refresh and try again.");
    const row: PaymentRow = {
      id: payment.id,
      provider: "TEST-" + payment.id.slice(0, 8),
      gateway: "DEMO",
      currency: "INR",
      amount: payment.amount,
      status: "PENDING",
      createdAt: payment.createdAt,
      updatedAt: now,
      application: {
        id: application.id,
        number: application.number,
        service: { name: application.snapshot.name },
        status: "PAYMENT_PENDING",
        user: {
          id: "local-" + application.id,
          name: "Demo applicant",
          email: application.number,
          mobile: "—",
        },
      },
      payments: [
        {
          id: payment.id,
          provider: payment.id,
          status: "PENDING",
          amount: payment.amount,
          method: payment.provider.replaceAll(" ", "_").toUpperCase(),
          createdAt: payment.createdAt,
          updatedAt: now,
          paidAt: payment.createdAt,
          failureCode: null,
          cardholderName: null,
          cardLast4: null,
          bankReference: null,
          refund: null,
          proof: {
            id: demoId(),
            submittedAt: now,
            verifiedBy: null,
            verifiedAt: null,
          },
        },
      ],
    };
    return { id: payment.id, file, row };
  });
}
export async function verifyDemoProof(paymentId: string, proofId: string) {
  await update(paymentId, (review) => {
    const attempt = review?.row.payments[0];
    if (
      !review ||
      !attempt?.proof ||
      attempt.proof.id !== proofId ||
      attempt.proof.verifiedAt
    )
      throw Error("Screenshot changed. Refresh before reviewing again.");
    attempt.proof.verifiedAt = new Date().toISOString();
    attempt.proof.verifiedBy = { name: "Demo admin" };
    attempt.status = review.row.status = "SUCCESS";
    review.row.updatedAt = attempt.updatedAt = attempt.proof.verifiedAt;
    review.row.application.status = "PAID_PENDING_APPROVAL";
    return review;
  });
}
export async function approveDemoApplication(
  orderId: string,
  applicationId: string,
) {
  await update(orderId, (review) => {
    if (
      !review ||
      review.row.application.id !== applicationId ||
      review.row.status !== "SUCCESS" ||
      !review.row.payments[0].proof?.verifiedAt ||
      review.row.application.status !== "PAID_PENDING_APPROVAL" ||
      review.approvedAt
    )
      throw Error("This application is not awaiting approval.");
    review.approvedAt = new Date().toISOString();
    review.row.application.status = "APPROVED";
    review.row.updatedAt = review.approvedAt;
    return review;
  });
}
export async function demoImage(paymentId: string, proofId: string) {
  const item = await readReview(paymentId);
  if (item?.row.payments[0].proof?.id !== proofId)
    throw Error("Screenshot unavailable");
  return item.file;
}
