import { forms, isRegistrationPath } from "./registration-options";

export const demo = process.env.NEXT_PUBLIC_STATIC_DEMO !== "false";
export const demoLogin = {
  email: "demo@example.com",
  password: "DemoPass1234",
};

export const demoMethods = ["UPI", "Debit Card", "Credit Card"] as const;
export const demoFee = 49900;
export const services = ["Graduation", "Participation", "Experience"].map(
  (title, index) => ({
    id: title.toLowerCase(),
    code: title.toLowerCase(),
    name: title + " Certificate",
    category: { name: title === "Experience" ? "Professional" : "Education" },
    description:
      "Preview a " + title.toLowerCase() + " certificate application.",
    eligibility: "Demo applicants",
    instructions:
      "Use fictional information. After demo payment you can download a sample PDF.",
    processing: "Instant demo",
    sampleNumber: "SAMPLE-00" + (index + 1),
    fee: demoFee,
    tax: 0,
    certificateFormFields: [],
  }),
);

const sessionKey = "certifyone.demo.session";
const accountKey = (email: string) => "certifyone.demo.account." + email;
const previewKey = "certifyone.demo.preview";

// Local test records also need IDs on phones accessing a LAN preview over HTTP.
export function demoId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

async function passwordKey(password: string, salt: string) {
  if (!crypto.subtle)
    throw Error(
      "Open this site over HTTPS or localhost for personal accounts, or use the demo login.",
    );
  const encode = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encode.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: encode.encode(salt),
      iterations: 600000,
    },
    key,
    256,
  );
  return btoa(String.fromCharCode(...new Uint8Array(bits)));
}

export async function demoRequest(url: string, data?: any): Promise<any> {
  if (url === "/content")
    return {
      about:
        "Try the full Udyamseva application flow with fictional details, simulated payments and sample certificates.",
      privacy:
        "Demo accounts, applications and tickets are saved in this browser. Use fictional details and a unique test password. Clear site data to remove your demo records.",
      terms:
        "Use fictional details and the supplied test payment options. All certificates are samples with no official validity.",
      refunds: "Demo payments do not move money. No refund is needed.",
      contact:
        "Sign in to try a support ticket. Demo tickets stay in this browser and are not sent to staff.",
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
  if (url === "/auth/logout") {
    sessionStorage.removeItem(sessionKey);
    return {};
  }
  const signingIn = url === "/auth/login";
  const registering = url === "/auth/register";
  const session = sessionStorage.getItem(sessionKey);
  const email =
    signingIn || registering ? data.email.trim().toLowerCase() : session;
  if (!email) {
    if (url === "/me" && !data) return null;
    throw Error("Please log in to your demo account.");
  }
  // The published credentials only open an isolated, tab-local sample profile.
  const preview = signingIn
    ? email === demoLogin.email && data.password === demoLogin.password
    : !registering && session === previewKey;
  const key = preview ? previewKey : accountKey(email);
  const storage = preview ? sessionStorage : localStorage;
  let account = JSON.parse(
    storage.getItem(key) || sessionStorage.getItem(key) || "null",
  );
  const save = () => {
    storage.setItem(key, JSON.stringify(account));
    if (!preview) sessionStorage.removeItem(key);
  };
  if (registering && email === demoLogin.email)
    throw Error(
      "This email is reserved for the demo. Use another email to register.",
    );
  if (registering && account)
    throw Error("This email is already registered. Please log in.");
  if (registering || (signingIn && preview && !account)) {
    const id = demoId();
    account = {
      user: {
        id,
        email,
        role: "USER",
        name: preview ? "Demo User" : data.name.trim(),
        mobile: preview ? "9000000000" : data.mobile,
        preview,
      },
      password: preview ? undefined : await passwordKey(data.password, id),
      applications: [],
      tickets: [],
      notifications: [
        {
          id: "welcome",
          createdAt: new Date().toISOString(),
          message: "Welcome to the Udyamseva demo.",
        },
      ],
    };
    save();
    if (registering) return {};
  }
  if (signingIn) {
    if (
      !account ||
      (!preview &&
        account.password !==
          (await passwordKey(data.password, account.user.id)))
    )
      throw Error("Incorrect email or password.");
    sessionStorage.setItem(sessionKey, preview ? previewKey : email);
    return {};
  }
  if (!account) throw Error("Demo session expired.");
  const { user, applications, tickets, notifications } = account;
  const now = new Date().toISOString();
  if (url === "/me") {
    if (data) {
      user.name = data.name;
      user.mobile = data.mobile;
      save();
    }
    return user;
  }
  if (url === "/auth/change") {
    if (preview) throw Error("The demo password is fixed.");
    if (data.password !== data.confirm) throw Error("Passwords must match");
    if ((await passwordKey(data.current, user.id)) !== account.password)
      throw Error("Incorrect current password");
    account.password = await passwordKey(data.password, user.id);
    save();
    sessionStorage.removeItem(sessionKey);
    return {};
  }
  if (url === "/notifications") return notifications;
  if (url === "/notifications/welcome") {
    notifications[0].read = true;
    save();
    return {};
  }
  if (url === "/support") {
    if (!data) return tickets;
    const ticket = data.id
      ? tickets.find((t: any) => t.id === data.id)
      : {
          id: demoId(),
          subject: data.subject,
          userId: user.id,
          supportMessages: [],
        };
    if (!data.id) tickets.unshift(ticket);
    ticket.supportMessages.push({
      id: demoId(),
      userId: user.id,
      body: data.body,
      createdAt: now,
    });
    ticket.closed = !!data.closed;
    save();
    return ticket;
  }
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
      user,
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
