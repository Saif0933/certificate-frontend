import { forms, isRegistrationPath } from "./registration-options";
import { demoId, demoFee, demoMethods, services } from "./demo";
const guestKey = "udyamseva.demo.guest";

export async function demoRequest(url: string, data?: any): Promise<any> {
  if (url === "/content")
    return {
      about:
        "Try the full Udyamseva application flow with fictional details, simulated payments and sample certificates.",
      privacy:
        "Demo applications are saved in this browser. Use fictional details. Clear site data to remove your demo records.",
      terms:
        "Use fictional details and the supplied test payment options. All certificates are samples with no official validity.",
      refunds: "Demo payments do not move money. No refund is needed.",
      contact: "Demo requests stay in this browser and are not sent to staff.",
    };
  if (url === "/services") return services;
  if (url.startsWith("/services/"))
    return services.find((s) => s.code === url.split("/")[2]) ?? null;
  if (url.startsWith("/verify/")) {
    const number = decodeURIComponent(url.slice(8)).trim().toUpperCase();
    const service = services.find((s) => s.sampleNumber === number);
    return service
      ? {
          status: "SAMPLE_MATCH",
          number,
          type: service.name,
          issuer: "Udyamseva Demo",
          issued: "2026-01-15",
          code: service.code,
        }
      : { status: "NOT_FOUND" };
  }
  const applications = JSON.parse(localStorage.getItem(guestKey) || "[]");
  const save = () =>
    localStorage.setItem(guestKey, JSON.stringify(applications));
  const now = new Date().toISOString();
  if (url.startsWith("/applications")) {
    const pending = applications.filter(
      (a: any) =>
        a.paymentOrder?.status === "PENDING" ||
        a.status === "PAID_PENDING_APPROVAL" ||
        (a.status === "TEST_PAYMENT_COMPLETE" &&
          a.paymentOrder?.payments[0]?.proof?.verifiedAt),
    );
    if (pending.length) {
      const { readReview } = await import("./demo-reviews");
      for (const a of pending) {
        const payment = a.paymentOrder.payments[0];
        const review = await readReview(payment.id);
        if (!review || review.row.application.id !== a.id) continue;
        const proof = review.row.payments[0].proof;
        payment.proof = proof;
        if (!proof?.verifiedAt) continue;
        if (
          a.paymentOrder.status === "PENDING" ||
          a.status === "TEST_PAYMENT_COMPLETE"
        ) {
          payment.status = a.paymentOrder.status = "SUCCESS";
          a.status = "PAID_PENDING_APPROVAL";
          a.applicationStatusHistorys.push({
            id: demoId(),
            status: a.status,
            createdAt: proof.verifiedAt,
            remarks: "Payment verified by demo admin",
          });
          save();
        }
        if (!review.approvedAt || review.row.application.status !== "APPROVED")
          continue;
        a.status = "APPROVED";
        if (!a.snapshot.registrationPath) {
          const service = services.find((s) => s.id === a.snapshot.id);
          if (!service) throw Error("Sample certificate unavailable.");
          a.issuedCertificates = [
            {
              id: service.code,
              number: service.sampleNumber,
              createdAt: review.approvedAt,
            },
          ];
        }
        a.applicationStatusHistorys.push({
          id: demoId(),
          status: a.status,
          createdAt: review.approvedAt,
          remarks: "Application approved by demo admin",
        });
        save();
      }
    }
  }
  if (url === "/applications/track") {
    const number = data.number.trim().toUpperCase();
    const match = applications.find((a: any) => a.number === number);
    if (!match) return { application: null };
    const payment = match.paymentOrder?.payments.find(
      (p: any) => p.status === "PENDING" && p.paidAt,
    );
    return {
      application: {
        id: match.id,
        number,
        name: match.snapshot.name,
        status: match.status,
        submitted: match.submitted,
        proofSubmitted: payment ? !!payment.proof : null,
      },
    };
  }
  if (url === "/applications") {
    if (!data) return applications;
    const path: string = data.registrationPath ?? "";
    const registration = isRegistrationPath(path);
    if (registration) {
      if (!data.requestId) throw Error("Missing checkout reference.");
      const pending = applications.find(
        (item: any) =>
          item.snapshot.registrationPath === path &&
          (item.requestId === data.requestId ||
            item.status === "PAYMENT_PENDING" ||
            item.status === "PAID_PENDING_APPROVAL"),
      );
      if (pending) return pending;
    }
    const snapshot = registration
      ? {
          registrationPath: path,
          name: forms[path].title + " · Test checkout",
          fee: demoFee,
          tax: 0,
        }
      : services.find((s) => s.id === data.serviceId);
    if (!snapshot) throw Error("Unknown demo service");
    const status = registration ? "PAYMENT_PENDING" : "DRAFT";
    const draft = {
      id: demoId(),
      ...(registration && { requestId: data.requestId, submitted: now }),
      number: "DEMO-" + (applications.length + 1),
      user: { name: "", mobile: "", email: "" },
      snapshot,
      status,
      issuedCertificates: [],
      applicationDocuments: [],
      applicationStatusHistorys: [{ id: demoId(), status, createdAt: now }],
    };
    applications.unshift(draft);
    save();
    return draft;
  }
  if (url.startsWith("/applications/")) {
    const [, , id, action] = url.split("/");
    const application = applications.find((a: any) => a.id === id);
    if (!application) throw Error("Unknown demo application");
    // Drafts created before checkout was added had a zero fee.
    if (application.status === "DRAFT" && application.snapshot.fee === 0)
      application.snapshot.fee = demoFee;
    if (!data) return application;
    if (action === "pay") {
      if (application.status !== "PAYMENT_PENDING" || application.paymentOrder)
        throw Error("This application is not awaiting payment.");
      if (!demoMethods.includes(data.method))
        throw Error("Choose a payment method.");
      const payment = {
        id: demoId(),
        provider: data.method,
        amount: application.snapshot.fee + application.snapshot.tax,
        status: "PENDING",
        paidAt: now,
        createdAt: now,
      };
      application.paymentOrder = { status: "PENDING", payments: [payment] };
    } else if (
      action === "status" &&
      !application.paymentOrder &&
      data.status === "CANCELLED" &&
      ["DRAFT", "SUBMITTED", "PAYMENT_PENDING"].includes(application.status)
    ) {
      application.status = "CANCELLED";
    } else {
      if (
        application.status !== "DRAFT" ||
        !["save", "personal", "submit"].includes(action)
      )
        throw Error("This application cannot be edited.");
      if (data.applicant) application.snapshot.applicant = data.applicant;
      if (action === "submit") {
        application.status = "PAYMENT_PENDING";
        application.submitted = now;
      }
    }
    if (["submit", "status", "pay"].includes(action)) {
      application.applicationStatusHistorys.push({
        id: demoId(),
        status: application.status,
        createdAt: now,
      });
    }
    save();
    return application;
  }
  throw Error("This feature is unavailable in demo mode.");
}
