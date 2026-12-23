import {
  orderStatus,
  pageSize,
  type Account,
  type PaymentRow,
  type UserDetail,
} from "../../shared/admin";
import { reviews, readReview, approveDemoApplication } from "../demo-reviews";

// Fictional fixtures only. The preview never reads browser accounts or staff APIs.
const people = [
  "Ananya Sharma",
  "Rohan Mehta",
  "Priya Nair",
  "Ishaan Kapoor",
  "Kavya Singh",
  "Arjun Patel",
  "Sara Khan",
  "Amit Das",
  "Neha Joshi",
  "Aarav Verma",
  "Diya Rao",
  "Zoya Ali",
];
const services = ["New Registration", "UAM Migration", "Assisted UAM"];
const states = ["Maharashtra", "Delhi", "Karnataka"];
const statuses = [
  "SUCCESS",
  "PENDING",
  "SUCCESS",
  "FAILED",
  "SUCCESS",
  "PENDING",
  "SUCCESS",
  "SUCCESS",
  "FAILED",
  "SUCCESS",
  "PENDING",
];
const at = (i: number, hour = 9) =>
  new Date(Date.UTC(2026, 11, 21 - i, hour, 24)).toISOString();
const users: Account[] = people.map((name, i) => ({
  id: "demo-user-" + (120 - i),
  name,
  email: name.toLowerCase().replace(" ", ".") + "@example.test",
  mobile: "00000" + (10021 - i),
  verified: i % 4 !== 1,
  active: i !== 5,
  createdAt: at(i),
  role: "USER",
  applications: Number(i < statuses.length),
}));
const payments: PaymentRow[] = statuses.map((status, i) => {
  const user = users[i],
    createdAt = at(i, 10),
    id = String(1059 - i);
  const method = ["UPI", "DEBIT_CARD", "CREDIT_CARD"][i % 3];
  return {
    id: "demo-order-" + id,
    provider: "ORD-" + id,
    gateway: "DEMO",
    amount: 49900,
    currency: "INR",
    createdAt,
    updatedAt: createdAt,
    status,
    application: {
      id: "application-" + id,
      number: "UDY-" + id,
      service: { name: services[i % 3] },
      status:
        i === 6
          ? "REJECTED"
          : status === "SUCCESS"
            ? "PAID_PENDING_APPROVAL"
            : "PAYMENT_PENDING",
      user,
    },
    payments:
      status === "PENDING"
        ? []
        : [
            {
              id: "demo-payment-" + id,
              provider: "PAY-" + id,
              amount: 49900,
              createdAt,
              updatedAt: createdAt,
              method,
              status,
              paidAt: status === "SUCCESS" ? createdAt : null,
              failureCode: status === "FAILED" ? "PAYMENT_DECLINED" : null,
              bankReference: status === "SUCCESS" ? "DEMO" + id : null,
              cardLast4: method === "UPI" ? null : "4242",
              cardholderName: method === "UPI" ? null : user.name,
              refund:
                i === 6
                  ? {
                      id: "demo-refund-" + id,
                      provider: "REF-" + id,
                      status: "PROCESSED",
                      createdAt,
                      updatedAt: createdAt,
                      amount: 49900,
                    }
                  : null,
            },
          ],
  };
});
function sampleOrder(row: PaymentRow): PaymentRow {
  return localStorage.getItem("udyamseva.preview.approved." + row.id)
    ? { ...row, application: { ...row.application, status: "APPROVED" } }
    : row;
}
export async function payment(id: string) {
  const sample = payments.find((p) => p.id === id);
  if (sample) return sampleOrder(sample);
  const review = await readReview(id);
  if (!review) throw Error("Payment unavailable.");
  return review.row;
}
export async function approve(orderId: string, applicationId: string) {
  const sample = payments.find((p) => p.id === orderId);
  if (!sample) return approveDemoApplication(orderId, applicationId);
  const order = sampleOrder(sample);
  if (
    order.application.id !== applicationId ||
    order.application.status !== "PAID_PENDING_APPROVAL" ||
    orderStatus(order) !== "SUCCESS"
  )
    throw Error("Application unavailable.");
  localStorage.setItem("udyamseva.preview.approved." + orderId, "yes");
}
export async function summary() {
  const orders = (await reviews()).map((r) => r.row).concat(payments);
  return {
    users: users.length,
    applications: orders.length,
    collected: orders
      .filter((p) => p.status === "SUCCESS")
      .reduce((sum, p) => sum + p.amount, 0),
    pending: orders.filter((p) => p.status === "PENDING").length,
  };
}

export function detail(id: string): UserDetail {
  const index = users.findIndex((u) => u.id === id);
  const user = users[index];
  return {
    ...user,
    consent: user.createdAt,
    updatedAt: at(index, 11),
    lastLoginAt: at(index, 11),
    records: payments
      .filter((p) => p.application.user.id === id)
      .map(sampleOrder)
      .map((p) => {
        const i = index % 3;
        const fields: [string, string][] = [
          ["Applicant name", user.name],
          ["Email", user.email],
          ["Mobile", user.mobile],
          ["State", states[i]],
        ];
        if (i === 0)
          fields.push(
            ["Business name", "Nila Studio"],
            ["Office address", "12 Sample Road, Pune"],
            ["District", "Pune"],
            ["Pincode", "411001"],
            ["Organisation type", "Proprietorship"],
            ["Main activity", "Services"],
            ["Total employees", "6"],
          );
        if (i === 1)
          fields.push(
            ["UAM number", "XX00A0000000"],
            ["Changes requested", "Yes"],
            ["Requested updates", "Update the registered office address."],
          );
        if (i === 2)
          fields.push(["Udyam registration number", "UDYAM-XX-00-0000000"]);
        return {
          id: p.application.id,
          number: p.application.number,
          service: p.application.service.name,
          status: p.application.status,
          createdAt: p.createdAt,
          submitted: p.createdAt,
          fields,
          documents: [],
          order: p,
        };
      }),
  };
}
export async function list(
  tab: string,
  q: string,
  status: string,
  page: number,
) {
  const matches = (...items: (string | null | undefined)[]) =>
    items.some((x) => x?.toLowerCase().includes(q.toLowerCase()));
  const rows =
    tab === "users"
      ? users.filter(
          (u) =>
            matches(u.name, u.email, u.mobile, u.id) &&
            (status === "ALL" ||
              (status === "UNVERIFIED"
                ? !u.verified
                : u.active === (status === "ACTIVE"))),
        )
      : (await reviews())
          .map((r) => r.row)
          .sort((a, b) =>
            String(b.updatedAt).localeCompare(String(a.updatedAt)),
          )
          .concat(payments.map(sampleOrder))
          .filter((p) => {
            const u = p.application.user;
            return (
              (status === "ALL" ||
                orderStatus(p) === status ||
                (status === "AWAITING_APPROVAL" &&
                  p.application.status === "PAID_PENDING_APPROVAL" &&
                  orderStatus(p) === "SUCCESS") ||
                (status === "REVIEW" &&
                  p.payments.some((t) => t.proof && !t.proof.verifiedAt))) &&
              matches(
                u.name,
                u.email,
                u.mobile,
                u.id,
                p.id,
                p.provider,
                p.application.number,
                ...p.payments.flatMap((t) => [
                  t.id,
                  t.provider,
                  t.bankReference,
                  t.refund?.provider,
                ]),
              )
            );
          });
  return {
    total: rows.length,
    rows: rows.slice((page - 1) * pageSize, page * pageSize),
  };
}
