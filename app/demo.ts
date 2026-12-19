export const demo = process.env.NEXT_PUBLIC_STATIC_DEMO !== "false";
export const welcomeKey = "certifyone.demo.welcomeSeen";

export const demoMethods = ["UPI", "Debit Card", "Credit Card"] as const;
const demoFee = 49900;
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
const sample = "demo@example.com";

async function passwordKey(password: string, salt: string) {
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
        "Try the full CertifyOne application flow with fictional details, simulated payments and sample certificates.",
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
          issuer: "CertifyOne Demo",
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
  if ((signingIn || registering) && !crypto.subtle)
    throw Error(
      "Open this demo over HTTPS or localhost to sign in or register.",
    );
  const email =
    signingIn || registering
      ? data.email.trim().toLowerCase()
      : sessionStorage.getItem(sessionKey);
  if (!email) {
    if (url === "/me" && !data) return null;
    throw Error("Please log in to your demo account.");
  }
  const key = accountKey(email);
  let account = JSON.parse(
    localStorage.getItem(key) || sessionStorage.getItem(key) || "null",
  );
  const save = () => {
    localStorage.setItem(key, JSON.stringify(account));
    sessionStorage.removeItem(key);
  };
  if (registering && (account || email === sample))
    throw Error("This email is already registered. Please log in.");
  if (registering || (signingIn && email === sample && !account)) {
    const id = crypto.randomUUID();
    account = {
      user: {
        id,
        email,
        role: "USER",
        name: registering ? data.name : "Demo User",
        mobile: registering ? data.mobile : "9000000000",
      },
      password: await passwordKey(
        registering ? data.password : "DemoPass1234",
        id,
      ),
      applications: [],
      tickets: [],
      notifications: [
        {
          id: "welcome",
          createdAt: new Date().toISOString(),
          message: "Welcome to the CertifyOne demo.",
        },
      ],
    };
    save();
    if (registering) {
      localStorage.setItem(welcomeKey, "1");
      return {};
    }
  }
  if (signingIn) {
    if (
      !account ||
      account.password !== (await passwordKey(data.password, account.user.id))
    )
      throw Error("Incorrect demo email or password.");
    sessionStorage.setItem(sessionKey, email);
    localStorage.setItem(welcomeKey, "1");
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
          id: crypto.randomUUID(),
          subject: data.subject,
          userId: user.id,
          supportMessages: [],
        };
    if (!data.id) tickets.unshift(ticket);
    ticket.supportMessages.push({
      id: crypto.randomUUID(),
      userId: user.id,
      body: data.body,
      createdAt: now,
    });
    ticket.closed = !!data.closed;
    save();
    return ticket;
  }
  if (url === "/applications") {
    if (!data) return applications;
    const snapshot = services.find((s) => s.id === data.serviceId);
    if (!snapshot) throw Error("Unknown demo service");
    const draft = {
      id: crypto.randomUUID(),
      number: "DEMO-" + (applications.length + 1),
      user,
      snapshot,
      status: "DRAFT",
      issuedCertificates: [],
      applicationDocuments: [],
      applicationStatusHistorys: [
        { id: "draft", status: "DRAFT", createdAt: now },
      ],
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
        id: crypto.randomUUID(),
        provider: data.method,
        amount: application.snapshot.fee + application.snapshot.tax,
        status: "SUCCESS",
        createdAt: now,
      };
      application.paymentOrder = { status: "SUCCESS", payments: [payment] };
      const service = services.find((s) => s.id === application.snapshot.id);
      if (!service) throw Error("Sample certificate unavailable.");
      application.issuedCertificates = [
        { id: service.code, number: service.sampleNumber, createdAt: now },
      ];
      application.status = "CERTIFICATE_ISSUED";
    } else if (
      action === "status" &&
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
        id: crypto.randomUUID(),
        status: application.status,
        createdAt: now,
      });
    }
    save();
    return application;
  }
  throw Error("This feature is unavailable in demo mode.");
}
