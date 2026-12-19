export const demo =
  process.env.NODE_ENV === "development" &&
  process.env.NEXT_PUBLIC_STATIC_DEMO !== "false";

export const demoMethods = ["UPI", "Debit Card", "Credit Card"] as const;
const demoFee = 49900;
const services = ["Graduation", "Participation", "Experience"].map((title) => ({
  id: title.toLowerCase(),
  code: title.toLowerCase(),
  name: title + " Certificate",
  category: { name: title === "Experience" ? "Professional" : "Education" },
  description: "Preview a " + title.toLowerCase() + " certificate application.",
  eligibility: "Demo applicants",
  instructions: "Use fictional information. No certificate will be issued.",
  processing: "Simulation only",
  fee: demoFee,
  tax: 0,
  certificateFormFields: [],
}));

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
  if (url === "/content") return {};
  if (url === "/services") return services;
  if (url.startsWith("/services/"))
    return services.find((s) => s.code === url.split("/")[2]) ?? null;
  if (url.startsWith("/verify/"))
    return { status: "Verification unavailable in demo mode" };
  if (url === "/auth/logout") {
    sessionStorage.removeItem(sessionKey);
    return {};
  }
  const signingIn = url === "/auth/login";
  const registering = url === "/auth/register";
  const email =
    signingIn || registering
      ? data.email.trim().toLowerCase()
      : sessionStorage.getItem(sessionKey);
  if (!email) {
    if (url === "/me" && !data) return null;
    throw Error("Please log in to your demo account.");
  }
  const key = accountKey(email);
  let account = JSON.parse(sessionStorage.getItem(key) || "null");
  const save = () => sessionStorage.setItem(key, JSON.stringify(account));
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
    if (registering) return {};
  }
  if (signingIn) {
    if (
      !account ||
      account.password !== (await passwordKey(data.password, account.user.id))
    )
      throw Error("Incorrect demo email or password.");
    sessionStorage.setItem(sessionKey, email);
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
      application.status = "PAID_PENDING_APPROVAL";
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
