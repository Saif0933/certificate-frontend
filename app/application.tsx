import { ApplicantForm, ApplicantSummary } from "./applicant";
import type { Applicant } from "../shared/applicant";
import { useState } from "react";
import { useData, post, run, label, date, money, Load } from "./client";
import { Form, saved } from "./forms";
import { demo } from "./demo";
import { portalUrl } from "./registration-options";
import { RegistrationForm, registrationFields } from "./registration-form";
import dynamic from "next/dynamic";
import { Download } from "./download";
import { useSearchDelay } from "./client";
const DemoCheckout = dynamic(
  () => import("./demo-checkout").then((m) => m.DemoCheckout),
  { loading: () => <p role="status">Loading test checkout…</p> },
);
import { PaymentProof } from "./payment-proof";
import { Sample } from "./samples";
export function Answers({ a, data }: any) {
  return (
    <div className="stack">
      {a.snapshot.certificateFormFields.map((f: any) => {
        const d = a.applicationDocuments.find((x: any) => x.key === f.key);
        return (
          <div key={f.key}>
            <b>{f.label}</b>
            {d ? (
              <Download title={d.name} path={"/documents/" + d.id} />
            ) : (
              <p>{data[f.key] || "—"}</p>
            )}
          </div>
        );
      })}
    </div>
  );
}
function Wizard({ a, base, values }: any) {
  const [step, set] = useState(0),
    [applicant, setApplicant] = useState<Applicant>(
      a.snapshot.applicant ?? {
        name: a.user.name,
        email: a.user.email,
        mobile: a.user.mobile,
      },
    ),
    [data, change] = useState(values),
    [busy, wait] = useState(false);
  const hasFiles = a.snapshot.certificateFormFields.some((f: any) =>
    ["document", "image"].includes(f.kind),
  );
  const steps = hasFiles ? [0, 1, 2] : [0, 2];
  const save = (action: "personal" | "save" | "submit") => {
    if (busy) return;
    wait(true);
    run(
      async () => {
        await post(base + "/" + action, { applicant, answers: data });
        if (action === "personal") set(hasFiles ? 1 : 2);
      },
      action === "save"
        ? "Saved"
        : action === "submit" && !demo
          ? "Application submitted"
          : "",
    ).finally(() => wait(false));
  };
  return (
    <div className="panel stack">
      <div className="text-sm font-semibold text-blue-700" aria-live="polite">
        Step {steps.indexOf(step) + 1} of {steps.length}
      </div>
      <h3 aria-live="polite">
        {
          ["Personal information", "Upload documents", "Review application"][
            step
          ]
        }
      </h3>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (busy) return;
          if (step === 1) set(2);
          else save(step === 2 ? "submit" : "personal");
        }}
      >
        {step === 0 && (
          <ApplicantForm value={applicant} change={setApplicant} busy={busy} />
        )}
        {step === 2 ? (
          <>
            <ApplicantSummary value={applicant} />
            <Answers a={a} data={data} />
          </>
        ) : (
          a.snapshot.certificateFormFields.map((f: any) => {
            const file = ["document", "image"].includes(f.kind),
              d = a.applicationDocuments.find((x: any) => x.key === f.key);
            if (file !== (step === 1)) return null;
            const props = {
              disabled: busy,
              required: f.required,
              value: data[f.key] || "",
              onChange: (e: any) =>
                change({ ...data, [f.key]: e.target.value }),
            };
            return (
              <div key={f.key}>
                <label>
                  {f.label}
                  {f.required ? " *" : ""}
                  {file ? (
                    <input
                      type="file"
                      disabled={busy}
                      required={f.required && !d}
                      accept={
                        f.kind === "image"
                          ? ".jpg,.jpeg,.png"
                          : ".jpg,.jpeg,.png,.pdf"
                      }
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const form = new FormData();
                        form.append("key", f.key);
                        form.append("file", file);
                        wait(true);
                        run(
                          () => post(base + "/file", form),
                          "Uploaded",
                        ).finally(() => wait(false));
                        e.target.value = "";
                      }}
                    />
                  ) : f.kind === "dropdown" ? (
                    <select {...props}>
                      <option value="">Choose…</option>
                      {f.options.map((o: string) => (
                        <option key={o}>{o}</option>
                      ))}
                    </select>
                  ) : f.kind === "radio" ? null : f.kind === "checkbox" ? (
                    <input
                      type="checkbox"
                      disabled={busy}
                      checked={data[f.key] === "yes"}
                      required={f.required}
                      onChange={(e) =>
                        change({
                          ...data,
                          [f.key]: e.target.checked ? "yes" : "",
                        })
                      }
                    />
                  ) : ["address", "textarea"].includes(f.kind) ? (
                    <textarea {...props} />
                  ) : (
                    <input
                      {...props}
                      type={f.kind === "mobile" ? "tel" : f.kind}
                      min={f.min ?? undefined}
                      max={f.max ?? undefined}
                    />
                  )}
                </label>
                {f.kind === "radio" &&
                  f.options.map((o: string) => (
                    <label className="block" key={o}>
                      <input
                        {...props}
                        name={f.key}
                        type="radio"
                        value={o}
                        checked={props.value === o}
                      />
                      {o}
                    </label>
                  ))}
                {d && <span>{d.name}</span>}
              </div>
            );
          })
        )}
        <div className="actions">
          {step > 0 && (
            <button
              type="button"
              className="outlineBtn"
              disabled={busy}
              onClick={() => set(step === 2 && hasFiles ? 1 : 0)}
            >
              Back
            </button>
          )}
          <button
            className="outlineBtn"
            type="button"
            disabled={busy}
            onClick={() => save("save")}
          >
            Save draft
          </button>
          <button type="submit" disabled={busy}>
            {busy
              ? "Please wait…"
              : step === 2
                ? demo
                  ? "Continue to payment"
                  : "Submit application"
                : "Continue"}
          </button>
        </div>
      </form>
    </div>
  );
}
async function pay(base: string, onPaid: () => void) {
  const order = await post(base + "/order");
  if (!(window as any).Razorpay)
    await new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = resolve;
      script.onerror = () => reject(Error("Checkout unavailable"));
      document.head.appendChild(script);
    });
  new (window as any).Razorpay({
    key: order.key,
    order_id: order.provider,
    amount: order.amount,
    currency: "INR",
    name: "Udyamseva",
    handler: (data: any) => {
      onPaid();
      return run(
        () => post("/payments/verify", data),
        "Payment submitted. Waiting for capture confirmation.",
      );
    },
  }).open();
}
function Review({ base, a, user }: any) {
  const admin = user.role !== "SUPPORT_EXECUTIVE",
    [term, search] = useState(""),
    [page, setPage] = useState(1),
    query = useSearchDelay(term),
    staff = useData(
      admin
        ? "/admin/users?staff=1&page=" +
            page +
            "&q=" +
            encodeURIComponent(query)
        : "",
    ),
    [remarks, set] = useState("");
  const actions: Record<string, string[]> = {
    SUBMITTED: ["UNDER_REVIEW"],
    UNDER_REVIEW: ["ACTION_REQUIRED", "REJECTED"],
    FOLLOW_UP_PENDING: [
      "UNDER_REVIEW",
      "ACTION_REQUIRED",
      "USER_CONFIRMED",
      "REJECTED",
    ],
    USER_CONFIRMED: ["PAYMENT_PENDING", "REJECTED"],
    PAID_PENDING_APPROVAL: ["APPROVED", "ACTION_REQUIRED", "REJECTED"],
  };
  const agents = staff.data?.rows.filter(
    (x: any) => x.role === "SUPPORT_EXECUTIVE" && x.active,
  );
  return (
    <section className="panel stack">
      <h3>Review and follow-up</h3>
      <a href={"tel:" + a.user.mobile}>Call {a.user.mobile}</a>
      {admin && (
        <>
          <label>
            Search support staff
            <input
              type="search"
              value={term}
              maxLength={120}
              onChange={(e) => {
                search(e.target.value);
                setPage(1);
              }}
            />
          </label>
          <div className="actions">
            {page > 1 && (
              <button onClick={() => setPage(page - 1)}>Previous staff</button>
            )}
            {page * 10 < staff.data?.total && (
              <button onClick={() => setPage(page + 1)}>More staff</button>
            )}
          </div>
        </>
      )}
      {agents?.length > 0 && (
        <Form
          fields={{ staffId: ["Assign to", agents] }}
          action="Assign"
          submit={async (data: any) => {
            await post(base + "/assign", data);
            saved();
          }}
        />
      )}
      {["UNDER_REVIEW", "FOLLOW_UP_PENDING"].includes(a.status) &&
        (admin || user.permissions.includes("call")) && (
          <Form
            fields={{
              outcome: [
                "Call outcome",
                [
                  "CALL_PENDING",
                  "CALL_COMPLETED",
                  "NO_RESPONSE",
                  "CALLBACK_REQUESTED",
                  "DOCUMENT_REQUIRED",
                  "USER_INTERESTED",
                  "USER_NOT_INTERESTED",
                  "USER_CONFIRMED",
                ],
              ],
              notes: ["Internal notes", "textarea"],
              next: ["Next follow-up", "datetime-local", true],
            }}
            action="Record call"
            submit={async (data: any) => {
              await post(base + "/call", {
                ...data,
                next: data.next ? new Date(data.next) : null,
              });
              saved();
            }}
          />
        )}
      {a.applicationFollowUps.map((f: any) => (
        <p key={f.id}>
          {date(f.called)} · {label(f.outcome)} · {f.notes} · Next{" "}
          {date(f.next)}
        </p>
      ))}
      {actions[a.status] && (
        <>
          <label>
            Remarks visible to applicant
            <textarea value={remarks} onChange={(e) => set(e.target.value)} />
          </label>
          <div className="actions">
            {actions[a.status]
              .filter(
                (s) =>
                  admin ||
                  (s === "UNDER_REVIEW" && user.permissions.includes("call")) ||
                  (s === "ACTION_REQUIRED" &&
                    user.permissions.includes("correct")),
              )
              .map((status) => (
                <button
                  key={status}
                  onClick={() =>
                    run(() => post(base + "/status", { status, remarks }))
                  }
                >
                  {
                    (
                      {
                        PAYMENT_PENDING: "Enable payment",
                        USER_CONFIRMED: "Confirm application",
                        ACTION_REQUIRED: "Request corrections",
                        APPROVED: "Approve",
                        REJECTED: "Reject",
                        UNDER_REVIEW: "Start review",
                      } as any
                    )[status]
                  }
                </button>
              ))}
          </div>
        </>
      )}
      {admin &&
        a.paymentOrder?.gateway !== "DEMO" &&
        ["APPROVED", "CERTIFICATE_ISSUED"].includes(a.status) && (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              run(() => post(base + "/issue", data));
            }}
          >
            <label>
              Official PDF (leave empty to generate)
              <input name="file" type="file" accept=".pdf" />
            </label>
            <label>
              <input name="authority" required type="checkbox" />I am authorized
              by the issuer to issue this credential.
            </label>
            <button>
              {a.status === "APPROVED"
                ? "Issue certificate"
                : "Reissue and revoke previous"}
            </button>
          </form>
        )}
      {admin &&
        a.paymentOrder?.gateway === "RAZORPAY" &&
        a.paymentMode === "razorpay" && (
          <button onClick={() => run(() => post(base + "/reconcile"))}>
            Reconcile payment
          </button>
        )}
    </section>
  );
}
export default function Application({ appId, user }: any) {
  const [awaitingCapture, setAwaitingCapture] = useState(false);
  const base = "/applications/" + appId,
    q = useData(base),
    a = q.data
      ? { ...q.data, user: q.data.snapshot.applicant || q.data.user }
      : null,
    owner = user.role === "USER";
  const values = Object.fromEntries(
    (a?.applicationFieldResponses || []).map((x: any) => [x.key, x.value]),
  );
  const submittedFields = a?.snapshot.registrationPath && registrationFields(a);
  const registrationSummary = submittedFields ? (
    <details>
      <summary>Submitted registration details</summary>
      <dl className="mt-3 grid gap-3 sm:grid-cols-2">
        {Object.entries(submittedFields).map(([name, value]) =>
          value ? (
            <div key={name}>
              <dt className="font-semibold">{name}</dt>
              <dd>{String(value)}</dd>
            </div>
          ) : null,
        )}
      </dl>
    </details>
  ) : null;
  if (owner && submittedFields && a.status === "ACTION_REQUIRED") {
    return (
      <RegistrationForm
        key={appId}
        path={a.snapshot.registrationPath}
        user={{
          name: submittedFields["Applicant name"],
          mobile: submittedFields["Mobile number"],
          email: submittedFields["Email ID"],
        }}
        correction={{
          id: appId,
          revision: a.registrationRevision,
          fields: submittedFields,
          reason: a.applicationStatusHistorys.at(-1)?.remarks,
        }}
      />
    );
  }
  if (owner && a?.status === "PAYMENT_PENDING") {
    const payment = a.paymentOrder?.payments.find(
      (p: any) => p.paidAt && p.status === "PENDING",
    );
    if (payment)
      return (
        <PaymentProof
          application={a}
          payment={payment}
          refresh={() => q.refetch()}
        />
      );
    if (
      demo ||
      a.paymentOrder?.gateway === "DEMO" ||
      (!a.paymentOrder && a.paymentMode === "demo")
    )
      return (
        <div className="stack">
          <DemoCheckout application={a} base={base} />
          {registrationSummary}
        </div>
      );
  }
  return (
    <Load query={q}>
      {a && (
        <div className="stack">
          <h1>{a.snapshot.name}</h1>
          {owner && a.status === "PAID_PENDING_APPROVAL" && (
            <div
              role="status"
              className="rounded-xl bg-amber-50 p-4 text-amber-900"
            >
              <strong>Awaiting admin approval</strong>
              <p>
                Your payment is verified. Your application is waiting for
                approval.
              </p>
            </div>
          )}
          {owner && a.status === "APPROVED" && (
            <div
              role="status"
              className="rounded-xl bg-emerald-50 p-4 text-emerald-900"
            >
              <strong>Application approved</strong>
              <p>
                Udyamseva has approved your {demo ? "demo " : ""}application{" "}
                {a.number}.
              </p>
            </div>
          )}
          {!demo && a.paymentOrder?.gateway === "DEMO" && (
            <p role="status">
              Demo payment · No money was charged. This application cannot issue
              an official certificate.
            </p>
          )}
          {demo && a.paymentOrder?.status === "SUCCESS" && (
            <div
              role="status"
              className="rounded-xl bg-emerald-50 p-4 text-emerald-900"
            >
              <strong>Demo payment successful</strong>
              <p>
                {a.paymentOrder.payments[0].provider} ·{" "}
                {money(a.paymentOrder.payments[0].amount)} · No money was
                charged.
              </p>
              <a href="/dashboard/payments">View payments</a>
            </div>
          )}
          <p>
            Tracking number · {a.number} · {label(a.status)} ·{" "}
            {money(a.snapshot.fee + a.snapshot.tax)}
          </p>
          {demo && a.snapshot.registrationPath ? (
            <div className="panel stack">
              <h3>Official registration</h3>
              <p>
                This test payment did not submit an application or issue a
                certificate. You can register for free on the official Udyam
                portal.
              </p>
              <a
                className="btn"
                href={portalUrl(a.snapshot.registrationPath)}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open official portal
              </a>
            </div>
          ) : submittedFields ? (
            registrationSummary
          ) : owner && ["DRAFT", "ACTION_REQUIRED"].includes(a.status) ? (
            <Wizard key={appId} a={a} base={base} values={values} />
          ) : (
            <>
              <ApplicantSummary value={a.user} />
              <Answers a={a} data={values} />
            </>
          )}
          {!demo &&
            a.paymentOrder?.payments.map((p: any) => (
              <p key={p.id}>
                {p.provider} · {label(p.status)} · {money(p.amount)}
              </p>
            ))}
          {owner &&
            a.status === "PAYMENT_PENDING" &&
            (awaitingCapture && a.paymentOrder?.status !== "FAILED" ? (
              <div className="panel stack" role="status">
                Waiting for payment confirmation. You can upload your screenshot
                once the payment is confirmed.
                <button onClick={() => q.refetch()}>Check status</button>
              </div>
            ) : (
              <button
                onClick={() =>
                  run(() => pay(base, () => setAwaitingCapture(true)), "")
                }
              >
                Pay now
              </button>
            ))}
          {owner &&
            [
              "DRAFT",
              "SUBMITTED",
              "UNDER_REVIEW",
              "FOLLOW_UP_PENDING",
              "USER_CONFIRMED",
            ].includes(a.status) && (
              <button
                className="outlineBtn"
                onClick={() =>
                  confirm("Cancel this application?") &&
                  run(() => post(base + "/status", { status: "CANCELLED" }))
                }
              >
                Cancel application
              </button>
            )}
          {!owner && <Review {...{ a, base, user }} />}
          {a.issuedCertificates.map((c: any) => (
            <div key={c.id}>
              {demo ? (
                <Sample code={c.id} />
              ) : (
                <>
                  {c.number}{" "}
                  {c.revoked ? (
                    "Revoked"
                  ) : owner ? (
                    <Download
                      path={"/certificates/" + c.id}
                      title="Download certificate"
                    />
                  ) : (
                    user.role !== "SUPPORT_EXECUTIVE" && (
                      <button
                        onClick={() =>
                          confirm("Revoke this certificate?") &&
                          run(() => post("/certificates/" + c.id + "/revoke"))
                        }
                      >
                        Revoke
                      </button>
                    )
                  )}
                </>
              )}
            </div>
          ))}
          <h3>Progress timeline</h3>
          {a.applicationStatusHistorys.map((h: any) => (
            <div className="border-l-4 border-teal-500 pl-3" key={h.id}>
              <b>{label(h.status)}</b> · {date(h.createdAt)}
              <p>{h.remarks}</p>
            </div>
          ))}
        </div>
      )}
    </Load>
  );
}
