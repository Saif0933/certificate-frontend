import { Login } from "./login";
import {
  registrationPaths,
  type RegistrationKind,
} from "../shared/registration";
import { demo } from "./demo";
import { Sample } from "./samples";
import { useForm } from "react-hook-form";
import { useState } from "react";
import { z } from "zod";
import { get, post, run, toast, useData, Load, money } from "./client";
export function Form({
  fields,
  initial = {},
  submit,
  action = "Save",
  children,
}: any) {
  const {
    register,
    handleSubmit,
    formState: { isSubmitting, isReady },
  } = useForm({ defaultValues: initial });
  return (
    <form
      method="post"
      className="stack"
      onSubmit={handleSubmit(async (data) => {
        await run(() => submit(data), "");
      })}
    >
      {Object.entries(fields as Record<string, any>).map(([k, v]) => {
        const [title, type = "text", optional = false] =
          typeof v === "string" ? [v] : v;
        const props = { ...register(k), required: !optional };
        return (
          <label key={k}>
            {type !== "checkbox" && title}
            {Array.isArray(type) ? (
              <select {...props}>
                {type.map((o: any) => (
                  <option key={o.id || o} value={o.id || o}>
                    {o.name || o}
                  </option>
                ))}
              </select>
            ) : type === "textarea" ? (
              <textarea {...props} />
            ) : (
              <input
                {...props}
                type={type}
                minLength={
                  type === "password" && k !== "current" ? 12 : undefined
                }
              />
            )}
            {type === "checkbox" && title}
          </label>
        );
      })}
      {children}
      <button disabled={!isReady || isSubmitting}>
        {isSubmitting ? "Please wait…" : action}
      </button>
    </form>
  );
}
export const contact = { name: "Full name", mobile: ["Mobile number", "tel"] },
  pass = {
    password: ["Password (12+ characters)", "password"],
    confirm: ["Confirm password", "password"],
  },
  email = ["Email address", "email"];
type AuthProps = {
  page: string;
  onRegistered?: (email: string) => void;
  registeredEmail?: string;
  onRegister?: () => void;
  onSignedIn?: () => void;
};
export function Auth({
  page,
  onRegistered,
  registeredEmail,
  onRegister,
  onSignedIn,
}: AuthProps) {
  const [done, set] = useState("");
  const [staffChallenge, setStaffChallenge] = useState(false);
  const submit = async (data: any) => {
    if (data.confirm && data.password !== data.confirm)
      throw Error("Passwords must match");
    if (data.email && !z.string().email().safeParse(data.email).success)
      throw Error("Enter a valid email address.");
    if (page === "register") {
      if (!data.name?.trim()) throw Error("Enter your full name.");
      if (!/^\+?\d{10,15}$/.test(data.mobile))
        throw Error("Enter a valid mobile number.");
    }
    const result = await post(
      "/auth/" + (page === "confirm-email" ? "verify" : page),
      { ...data, token: location.hash.slice(1) },
    );
    if (page === "register") {
      if (onRegistered) return onRegistered(data.email);
      location.replace("/login?registered=1");
    } else if (page === "login") {
      if (result.mfaRequired) {
        setStaffChallenge(true);
        return;
      }
      if (["ADMIN", "SUPER_ADMIN"].includes(result.role)) {
        location.assign("/admin");
        return;
      }
      if (onSignedIn) return onSignedIn();
      const dest = new URLSearchParams(location.search).get("service");
      location.assign(
        dest ? "/services/" + encodeURIComponent(dest) : "/dashboard",
      );
    } else
      set(
        page === "forgot"
          ? "Check your inbox for a link."
          : "Account updated. You can now log in.",
      );
  };
  if (page === "login")
    return (
      <Login
        submit={submit}
        staffChallenge={staffChallenge}
        registeredEmail={registeredEmail}
        onRegister={onRegister}
      />
    );
  const [title, fields] = (
    {
      register: [
        "Create account",
        {
          ...contact,
          email,
          ...pass,
          terms: ["I accept the terms and privacy policy", "checkbox"],
        },
      ],
      forgot: ["Forgot password", { email }],
      reset: ["Reset password", pass],
      "confirm-email": ["Verify email", {}],
    } as any
  )[page];
  if (onRegistered && page === "register")
    return <Form fields={fields} action={title} submit={submit} />;
  return (
    <section className="wrap narrow max-w-md">
      <div className="panel stack">
        <h1>{title}</h1>
        {done ? (
          <p role="status">{done}</p>
        ) : (
          <Form fields={fields} action={title} submit={submit} />
        )}
        <div className="actions">
          <a href="/login">Login</a>
          <a href="/terms">Terms</a>
          <a href="/privacy">Privacy</a>
        </div>
      </div>
    </section>
  );
}
export function Verify() {
  const [result, set] = useState<any>();
  const code =
    typeof window === "undefined"
      ? ""
      : new URLSearchParams(location.search).get("code");
  const q = useData(code ? "/verify/" + encodeURIComponent(code) : "");
  const info = result || q.data;
  return (
    <section className="wrap narrow stack">
      <h1>Verify certificate</h1>
      {demo && (
        <p>
          Try SAMPLE-001, SAMPLE-002 or SAMPLE-003. Only demo certificates can
          be checked here.
        </p>
      )}
      <Form
        fields={{ code: "Certificate number or secure code" }}
        action="Verify"
        submit={async ({ code }: any) =>
          set(await get("/verify/" + encodeURIComponent(code.trim())))
        }
      />
      <Load query={q}>
        {info && (
          <div className="panel stack">
            <h3>{info.status.replace("_", " ")}</h3>
            {demo && info.code && <Sample code={info.code} verify={false} />}
            {info.number && (
              <p>
                {info.number} · {info.type} · {info.issuer} · Issued{" "}
                {new Date(info.issued).toLocaleDateString()}
              </p>
            )}
          </div>
        )}
      </Load>
    </section>
  );
}
export function Service({ code, user }: any) {
  const q = useData("/services/" + encodeURIComponent(code)),
    s = q.data;
  return (
    <section className="wrap narrow">
      <Load query={q}>
        {s && (
          <div className="panel stack">
            <h1>{s.name}</h1>
            {demo && <Sample code={s.code} />}
            <p>{s.description}</p>
            <b>Eligibility</b>
            {s.eligibility}
            <b>Required documents</b>
            {s.registrationPath === "NEW_REGISTRATION"
              ? "Supporting document"
              : s.certificateFormFields
                  .filter(
                    (f: any) =>
                      ["document", "image"].includes(f.kind) && f.required,
                  )
                  .map((f: any) => f.label)
                  .join(", ") || "None"}
            <b>Instructions</b>
            {s.instructions}
            <p>Processing time · {s.processing}</p>
            <p>
              Fee {money(s.fee)} + tax {money(s.tax)}
            </p>
            <strong>Total {money(s.fee + s.tax)}</strong>
            {s.registrationPath ? (
              <a
                className="btn"
                href={registrationPaths[s.registrationPath as RegistrationKind]}
              >
                Open registration form
              </a>
            ) : user ? (
              <button
                onClick={() =>
                  run(
                    async () =>
                      location.assign(
                        "/dashboard/applications/" +
                          (await post("/applications", { serviceId: s.id })).id,
                      ),
                    "",
                  )
                }
              >
                Start application
              </button>
            ) : (
              <a
                className="btn"
                href={"/login?service=" + encodeURIComponent(code)}
              >
                Login to apply
              </a>
            )}
          </div>
        )}
      </Load>
    </section>
  );
}
const copy: Record<string, string> = {
  about:
    "Udyamseva helps applicants submit evidence, arrange verification by phone and access certificates issued by participating organizations. The issuing organization decides eligibility.",
  privacy:
    "We use account and application details to contact you, verify eligibility, process transactions and deliver certificates. Assigned staff can review your evidence. Public verification shows certificate details without your name or documents. Contact support to request access, correction or deletion.",
  terms:
    "Submit accurate information and only documents you have permission to share. Approval depends on verification by the issuer. Keep login and verification codes private.",
  refunds:
    "You can cancel before payment is enabled. A rejected paid application qualifies for a full refund to the original payment method. Contact support with your application number for assistance.",
};
export function Info({ page }: any) {
  const q = useData("/content");
  return (
    <section className="wrap narrow stack">
      <h1 className="capitalize">{page}</h1>
      {copy[page] ? (
        <p className="whitespace-pre-line">{q.data?.[page] || copy[page]}</p>
      ) : (
        <>
          <p>
            {q.data?.contact ||
              "Sign in to open a support ticket and track replies."}
          </p>
          {q.data?.email && (
            <a href={"mailto:" + q.data.email}>{q.data.email}</a>
          )}
          <a className="btn" href="/dashboard/support">
            Help and support
          </a>
        </>
      )}
    </section>
  );
}
export function saved() {
  toast("Saved");
}
