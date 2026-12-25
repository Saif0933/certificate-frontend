import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, X, ArrowRight, CheckCircle2 } from "lucide-react";
import { api, client, get, label, Load, post } from "../client";
import { demo } from "../demo";
import type {
  Account,
  Order,
  PaymentRow,
  UserDetail,
} from "../../shared/admin";
import s from "./admin.module.css";
import { ProofReview } from "./proof-review";

export type Selection = { id: string } | { payment: PaymentRow };
export function amount(value: number, currency: string) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value / 100);
}
export const method = (value?: string | null) =>
  value === "UPI" ? value : value ? label(value) : "—";
export function formatDate(value: Date | string | null, full = false) {
  return value
    ? new Intl.DateTimeFormat("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        ...(full ? { hour: "numeric", minute: "2-digit" } : {}),
        timeZone: "Asia/Kolkata",
      }).format(new Date(value)) + (full ? " IST" : "")
    : "—";
}
export function Identity({ user }: { user: Pick<Account, "name" | "email"> }) {
  const initials = user.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((n) => n[0])
    .join("")
    .toUpperCase();
  return (
    <div className={s.identity}>
      <span aria-hidden>{initials}</span>
      <div>
        <strong>{user.name}</strong>
        <small>{user.email}</small>
      </div>
    </div>
  );
}
export function Badge({ value }: { value: string }) {
  const tone = [
    "SUCCESS",
    "ACTIVE",
    "PROCESSED",
    "VERIFIED",
    "APPROVED",
  ].includes(value)
    ? "green"
    : ["FAILED", "INACTIVE", "REJECTED"].includes(value)
      ? "red"
      : value.includes("PENDING")
        ? "amber"
        : "purple";
  return (
    <span className={s.badge} data-tone={tone}>
      {label(value)}
    </span>
  );
}
function Fields({
  items,
}: {
  items: [string, string | number | null | undefined][];
}) {
  return (
    <dl className={s.fields}>
      {items.map(([key, value], i) =>
        value == null ? null : (
          <div key={key + i}>
            <dt>{key}</dt>
            <dd>{value}</dd>
          </div>
        ),
      )}
    </dl>
  );
}
type ApplicationRef = { id: string; number: string; status: string };

function Approval({
  order,
  application,
}: {
  order: Order;
  application: ApplicationRef;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (application.status === "APPROVED")
    return (
      <p role="status" className={s.approved}>
        <CheckCircle2 size={18} /> Application approved
      </p>
    );
  if (
    application.status !== "PAID_PENDING_APPROVAL" ||
    order.status !== "SUCCESS" ||
    !order.payments.some((t) => t.status === "SUCCESS" && !t.refund)
  )
    return null;
  async function approve() {
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      if (demo)
        await (await import("./preview")).approve(order.id, application.id);
      else
        await post("/applications/" + application.id + "/status", {
          status: "APPROVED",
          remarks: "Application approved by admin",
        });
    } catch {
      setError(
        "Unable to approve. Check the latest application status and try again.",
      );
    } finally {
      await client.invalidateQueries({ queryKey: ["admin"] });
      setBusy(false);
    }
  }
  return (
    <div className={s.approval}>
      <strong>Application {application.number}</strong>
      <p>
        Review the application details before approval. The applicant will see
        the decision in their dashboard.
      </p>
      {error && <p role="alert">{error}</p>}
      <button type="button" onClick={approve} disabled={busy}>
        <CheckCircle2 size={18} />
        {busy ? "Approving…" : "Approve"}
      </button>
    </div>
  );
}
function Transactions({
  order: o,
  application,
}: {
  order: Order;
  application: ApplicationRef;
}) {
  return (
    <section>
      <h3>
        Order <Badge value={o.status} />
      </h3>
      <Fields
        items={[
          ["Order reference", o.provider],
          ["Order ID", o.id],
          ["Gateway", o.gateway],
          ["Total", amount(o.amount, o.currency)],
          ["Currency", o.currency],
          ["Created", formatDate(o.createdAt, true)],
          ["Updated", formatDate(o.updatedAt, true)],
        ]}
      />
      <h3>Payment attempts ({o.payments.length})</h3>
      {o.payments.length === 0 && <p>No payment attempts yet.</p>}
      {o.payments.map((t) => (
        <section key={t.id} className={s.attempt}>
          <h4>
            {amount(t.amount, o.currency)} <Badge value={t.status} />
          </h4>
          <Fields
            items={[
              ["Transaction reference", t.provider],
              ["Payment ID", t.id],
              ["Method", method(t.method)],
              ["Bank reference", t.bankReference],
              ["Cardholder", t.cardholderName],
              ["Card", t.cardLast4 ? "•••• " + t.cardLast4 : null],
              ["Attempted", formatDate(t.createdAt, true)],
              ["Updated", formatDate(t.updatedAt, true)],
              ["Paid", t.paidAt ? formatDate(t.paidAt, true) : null],
              ["Failure code", t.failureCode],
            ]}
          />
          {t.proof ? (
            <ProofReview key={t.proof.id} attempt={t} />
          ) : t.paidAt && t.status === "PENDING" ? (
            <p>
              {t.proofRejection
                ? "Replacement requested · " + t.proofRejection
                : "Waiting for the user to upload a screenshot."}
            </p>
          ) : null}
          {t.refund && (
            <>
              <h4>
                Refund <Badge value={t.refund.status} />
              </h4>
              <Fields
                items={[
                  ["Refund ID", t.refund.id],
                  ["Reference", t.refund.provider],
                  ["Amount", amount(t.refund.amount, o.currency)],
                  ["Requested", formatDate(t.refund.createdAt, true)],
                  ["Updated", formatDate(t.refund.updatedAt, true)],
                ]}
              />
            </>
          )}
        </section>
      ))}
      <Approval key={application.id} order={o} application={application} />
    </section>
  );
}
function Attachment({ path, name }: { path: string; name: string }) {
  const [state, setState] = useState("idle");
  async function download() {
    setState("busy");
    try {
      if (path.startsWith("/documents/"))
        location.assign((await get(path)).url);
      else {
        const { data } = await api.get<Blob>(path, { responseType: "blob" });
        const url = URL.createObjectURL(data);
        const link = document.createElement("a");
        link.href = url;
        link.download = name;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
      }
      setState("idle");
    } catch {
      setState("error");
    }
  }
  return (
    <>
      <button disabled={state === "busy"} onClick={download}>
        <Download size={16} />
        {name}
      </button>
      {state === "error" && <p role="alert">Unable to download file.</p>}
    </>
  );
}
function Profile({ id }: { id: string }) {
  const query = useQuery<UserDetail>({
    queryKey: ["admin", "user", id],
    gcTime: 0,
    queryFn: async () =>
      demo
        ? (await import("./preview")).detail(id)
        : get("/admin/records/users/" + id),
  });
  const user = query.data;
  return (
    <Load query={query}>
      {user && (
        <>
          <Identity user={user} />
          <Fields
            items={[
              ["Mobile", user.mobile],
              ["User ID", user.id],
              ["Role", label(user.role)],
              ["Account", user.active ? "Active" : "Inactive"],
              ["Email verified", user.verified ? "Yes" : "No"],
              ["Joined", formatDate(user.createdAt, true)],
              ["Last login", formatDate(user.lastLoginAt, true)],
              ["Terms accepted", formatDate(user.consent, true)],
              ["Updated", formatDate(user.updatedAt, true)],
            ]}
          />
          <h3>Applications ({user.records.length})</h3>
          {!user.records.length && <p>No applications yet.</p>}
          {user.records.map((a, i) => (
            <details key={a.id} open={i === 0}>
              <summary>
                {a.service} · {a.number}
              </summary>
              <Badge value={a.status} />
              <Fields
                items={[
                  ["Application ID", a.id],
                  ["Created", formatDate(a.createdAt, true)],
                  ["Submitted", formatDate(a.submitted, true)],
                  ...a.fields,
                ]}
              />
              {a.documents.map((d) => (
                <Attachment key={d.path} {...d} />
              ))}
              {a.order ? (
                <Transactions order={a.order} application={a} />
              ) : (
                <p>No payment order yet.</p>
              )}
            </details>
          ))}
        </>
      )}
    </Load>
  );
}
export function Drawer({
  selected,
  select,
}: {
  selected: Selection;
  select: (v: Selection | null) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  useEffect(() => {
    ref.current?.scrollTo(0, 0);
    ref.current?.querySelector("button")?.focus();
  }, [selected]);
  const initial = "payment" in selected ? selected.payment : undefined;
  const { data: p } = useQuery<PaymentRow>({
    queryKey: ["admin", "order", initial?.id],
    enabled: !!initial,
    initialData: initial,
    gcTime: 0,
    refetchInterval: (query) =>
      query.state.data?.status === "PENDING" ||
      query.state.data?.application.status === "PAID_PENDING_APPROVAL"
        ? 15000
        : false,
    queryFn: async () =>
      demo
        ? (await import("./preview")).payment(initial!.id)
        : get("/admin/records/payments/" + initial!.id),
  });
  return (
    <dialog
      ref={ref}
      aria-labelledby="detail-heading"
      className={s.drawer}
      onCancel={() => select(null)}
      onClick={(e) => {
        if (e.target === ref.current) select(null);
      }}
    >
      <div>
        <div className={s.drawerHead}>
          <h2 id="detail-heading">{p ? "Payment details" : "User details"}</h2>
          <button onClick={() => select(null)} aria-label="Close details">
            <X size={20} />
          </button>
        </div>
        <div className={s.body}>
          {"id" in selected ? (
            <Profile id={selected.id} />
          ) : (
            p && (
              <>
                <Identity user={p.application.user} />
                {!p.application.user.id.startsWith("local-") && (
                  <button onClick={() => select({ id: p.application.user.id })}>
                    View user <ArrowRight size={16} />
                  </button>
                )}
                <Fields
                  items={[
                    ["Mobile", p.application.user.mobile],
                    ["Application", p.application.number],
                    ["Service", p.application.service.name],
                    ["Application status", label(p.application.status)],
                  ]}
                />
                <Transactions order={p} application={p.application} />
              </>
            )
          )}
        </div>
      </div>
    </dialog>
  );
}
