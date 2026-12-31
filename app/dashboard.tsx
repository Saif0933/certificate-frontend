import { Button } from "./ui/button";
import { useState } from "react";
import dynamic from "next/dynamic";
import { OtpToast } from "./otp-toast";
import { client, useSearchDelay, toast } from "./client";
import { pageSize } from "../shared/admin";
const Trends = dynamic(() => import("./trends"), {
  ssr: false,
  loading: () => (
    <div style={{ height: 280 }} role="status">
      Loading chart…
    </div>
  ),
});
import { Form, pass, contact, saved } from "./forms";
const Catalog = dynamic(() => import("./catalog").then((m) => m.Catalog));
import { Download } from "./download";
const Application = dynamic(() => import("./application"), {
  loading: () => <p role="status">Loading application…</p>,
});
import { useData, post, run, label, date, money, Load, logout } from "./client";
import { Management } from "./management";
import { demo } from "./demo";
import { Sample, SampleGallery } from "./samples";
function Overview({ rows, admin, summary }: any) {
  const q = useData(admin ? "/admin/stats" : "");
  const count = (s: string) => rows.filter((r: any) => r.status === s).length;
  const stats = q.data?.stats ||
    summary || {
      Applications: rows.length,
      Pending: rows.filter(
        (r: any) =>
          ![
            "REJECTED",
            "CANCELLED",
            "APPROVED",
            "CERTIFICATE_ISSUED",
            "TEST_PAYMENT_COMPLETE",
          ].includes(r.status),
      ).length,
      "Payment pending": count("PAYMENT_PENDING"),
      Approved: count("APPROVED") + count("CERTIFICATE_ISSUED"),
      Certificates: rows
        .flatMap((r: any) => r.issuedCertificates ?? [])
        .filter((c: any) => !c.revoked).length,
    };
  return (
    <>
      <div className="metrics">
        {Object.entries(stats).map(([k, v]) => (
          <div className="metric" key={k}>
            {k}
            <h3>{/Revenue|Refunded/.test(k) ? money(Number(v)) : String(v)}</h3>
          </div>
        ))}
      </div>
      {admin && (
        <Load query={q}>
          <Trends data={q.data?.trends ?? []} />
        </Load>
      )}
      <h3>Recent activity</h3>
    </>
  );
}

function Records({ page, user }: any) {
  const [term, search] = useState(""),
    [status, filter] = useState(""),
    [reverse, sort] = useState(false),
    [offset, set] = useState(0);
  const owner = user.role === "USER",
    admin = ["ADMIN", "SUPER_ADMIN"].includes(user.role);
  const query = useSearchDelay(term);
  const data = useData(
    demo
      ? "/applications"
      : "/applications?" +
          new URLSearchParams({
            view: page,
            page: String(offset / pageSize + 1),
            q: query,
            status,
            sort: reverse ? "asc" : "desc",
          }),
  );
  const rows = (demo ? data.data : data.data?.rows) || [];
  let list = !demo
    ? rows
    : rows.filter(
        (a: any) =>
          (!status || a.status === status) &&
          (a.number + " " + a.snapshot.name)
            .toLowerCase()
            .includes(term.toLowerCase()),
      );
  if (demo && reverse) list.reverse();
  if (page === "callbacks")
    list = list.filter(
      (a: any) =>
        a.applicationFollowUps?.[0]?.next && a.status === "FOLLOW_UP_PENDING",
    );
  if (page === "payments" || page === "refunds")
    list = list.flatMap((a: any) =>
      (a.paymentOrder?.payments || [])
        .filter((p: any) => page === "payments" || p.refund)
        .map((p: any) => ({ ...a, p })),
    );
  if (page === "certificates")
    list = list.flatMap((a: any) =>
      a.issuedCertificates.map((c: any) => ({ ...a, c })),
    );
  return (
    <>
      {page === "overview" ? (
        <Overview rows={rows} admin={admin} summary={data.data?.stats} />
      ) : (
        <div className="gridform">
          <input
            maxLength={120}
            value={term}
            type="search"
            placeholder="Search applications"
            aria-label="Search"
            onChange={(e) => {
              search(e.target.value);
              set(0);
            }}
          />
          <select
            value={status}
            aria-label="Status"
            onChange={(e) => {
              filter(e.target.value);
              set(0);
            }}
          >
            <option value="">All statuses</option>
            {Array.from(
              new Set<string>(
                data.data?.statuses ?? rows.map((a: any) => a.status),
              ),
            ).map((s) => (
              <option key={s} value={s}>
                {label(s)}
              </option>
            ))}
          </select>
          <button
            className="outlineBtn"
            onClick={() => {
              sort(!reverse);
              set(0);
            }}
          >
            {reverse ? "Oldest first" : "Newest first"}
          </button>
        </div>
      )}
      <Load query={data}>
        {demo && page === "certificates" && !list.length && <SampleGallery />}
        {!list.length && <p>No records found.</p>}
        {list
          .slice(
            demo ? offset : 0,
            demo ? offset + (page === "overview" ? 4 : pageSize) : undefined,
          )
          .map(
            ({
              id,
              number,
              snapshot,
              status,
              submitted,
              p,
              paymentOrder,
              c,
              applicationFollowUps: f,
            }: any) => (
              <div className="panel stack" key={p?.id || c?.id || id}>
                <h3>{snapshot.name}</h3>
                <p>
                  {number} · {date(submitted)} ·{" "}
                  {money(snapshot.fee + snapshot.tax)} ·{" "}
                  <b
                    role="status"
                    className={
                      status === "APPROVED"
                        ? "rounded-full bg-emerald-50 px-2 py-1 text-emerald-800"
                        : undefined
                    }
                  >
                    {label(status)}
                  </b>
                </p>
                {f?.[0]?.next && <p>Callback · {date(f[0].next)}</p>}
                {p && (
                  <>
                    <p>
                      {paymentOrder?.gateway === "DEMO" && (
                        <strong>Demo · </strong>
                      )}
                      {p.provider} · {date(p.createdAt)} · {p.status}{" "}
                      {p.refund && " · Refund " + p.refund.status}
                    </p>
                    {demo && <p>Demo reference · {p.id}</p>}
                    {p.status === "PENDING" && p.paidAt && (
                      <p>
                        {p.proof
                          ? "Pending admin verification"
                          : "Upload your payment screenshot to continue."}
                      </p>
                    )}
                    {owner && !demo && p.status === "SUCCESS" && (
                      <Download
                        title="Receipt"
                        path={"/payments/" + p.id + "/receipt"}
                      />
                    )}
                    {admin &&
                      ["REQUESTED", "FAILED", "PROCESSING"].includes(
                        p.refund?.status,
                      ) && (
                        <button
                          onClick={() =>
                            confirm(
                              paymentOrder?.gateway === "DEMO"
                                ? "Simulate full refund? No money will move."
                                : "Process or check this full refund?",
                            ) && run(() => post("/refunds/" + p.refund.id))
                          }
                        >
                          {p.refund.status === "FAILED"
                            ? "Retry refund"
                            : p.refund.status === "PROCESSING"
                              ? "Check refund"
                              : "Process refund"}
                        </button>
                      )}
                  </>
                )}
                {c && demo && <Sample code={c.id} />}
                {c && !demo && (
                  <>
                    <p>
                      {c.number} · {date(c.createdAt)} ·{" "}
                      {c.revoked
                        ? "Revoked"
                        : c.expires && Date.parse(c.expires) < Date.now()
                          ? "Expired"
                          : "Valid"}
                    </p>
                    {owner && !c.revoked && (
                      <div className="actions">
                        <Download
                          path={"/certificates/" + c.id + "?view=1"}
                          title="View certificate"
                        />
                        <Download
                          path={"/certificates/" + c.id}
                          title="Download PDF"
                        />
                      </div>
                    )}
                  </>
                )}
                <a href={"/dashboard/applications/" + id}>
                  {owner && p?.status === "PENDING" && p.paidAt && !p.proof
                    ? "Upload screenshot"
                    : "View details"}{" "}
                  →
                </a>
              </div>
            ),
          )}
      </Load>
      {page !== "overview" && (
        <div className="actions">
          {offset > 0 && (
            <button onClick={() => set(offset - pageSize)}>Previous</button>
          )}
          {offset + pageSize < (demo ? list.length : data.data?.total) && (
            <button onClick={() => set(offset + pageSize)}>Next</button>
          )}
        </div>
      )}
    </>
  );
}
function VerifyEmail() {
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <section className="panel stack">
      <p>Verify your email to receive updates.</p>
      {otp && (
        <>
          <OtpToast key={otp} code={otp} />
          <form
            key={"form-" + otp}
            className="stack"
            onSubmit={async (event) => {
              event.preventDefault();
              const code = new FormData(event.currentTarget).get("otp");
              setBusy(true);
              await run(async () => {
                await post("/auth/verify-local-otp", { otp: code });
                setOtp("");
                await client.invalidateQueries({ queryKey: ["/me"] });
              }, "Email verified");
              setBusy(false);
            }}
          >
            <label>
              Signup OTP
              <input
                required
                name="otp"
                autoComplete="one-time-code"
                inputMode="numeric"
                maxLength={6}
                pattern="[0-9]{6}"
              />
            </label>
            <button disabled={busy}>Verify OTP</button>
          </form>
        </>
      )}
      <button
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          await run(async () => {
            const result = await post("/auth/resend");
            if (result.verified) {
              await client.invalidateQueries({ queryKey: ["/me"] });
              return;
            }
            if (result.localOtp) setOtp(result.localOtp);
            else toast("Check your inbox for the verification link.");
          }, "");
          setBusy(false);
        }}
      >
        Resend verification email
      </button>
    </section>
  );
}
export default function Dashboard({ page, user, appId }: any) {
  const [open, toggle] = useState(false);
  const admin = ["ADMIN", "SUPER_ADMIN"].includes(user.role),
    owner = user.role === "USER";
  const records = [
    "overview",
    "applications",
    ...(owner ? [] : ["callbacks"]),
    ...(owner || admin ? ["payments", "certificates"] : []),
    ...(admin ? ["refunds"] : []),
  ];
  const links = [
    ...records,
    ...(admin ? ["catalog", "users", "reports", "audit"] : []),
    ...(user.role === "SUPER_ADMIN" ? ["settings"] : []),
    ...(!demo ? ["support"] : []),
    ...(user.guest ? [] : ["notifications", "profile"]),
  ];

  if (user.guest && !links.includes(page))
    return (
      <p className="wrap">
        Page unavailable. <a href="/">Go home</a>
      </p>
    );
  return (
    <div className="workspace wrap">
      <Button
        variant="outline"
        className="toggleSide"
        aria-controls="dashboard-links"
        aria-expanded={open}
        onClick={() => toggle(!open)}
      >
        Dashboard menu
      </Button>
      <aside id="dashboard-links" className={open ? "stack" : "stack folded"}>
        {!user.guest && <b>{user.name}</b>}
        {admin && <a href="/admin">Admin overview</a>}
        {links.map((k) => (
          <a
            key={k}
            className={page === k ? "selected" : ""}
            href={"/dashboard/" + k}
          >
            {owner && ["applications", "certificates"].includes(k)
              ? "My " + k
              : label(k)}
          </a>
        ))}
        <a href="/contact">Contact Us</a>
        {!user.guest && <button onClick={logout}>Log out</button>}
      </aside>
      <div className="stack">
        {appId ? (
          <Application {...{ user, appId }} />
        ) : (
          <>
            <h1>{label(page)}</h1>
            {user.guest && (
              <p>
                Only applications from this browser appear here.{" "}
                {demo
                  ? "Clearing site data removes demo records."
                  : "Access lasts up to 30 days. Save your tracking number before clearing cookies."}
              </p>
            )}
            {records.includes(page) ? (
              <>
                <Records key={page} {...{ page, user }} />
                {page === "overview" && !user.guest && (
                  <Management page="notifications" user={user} />
                )}
              </>
            ) : page === "catalog" && admin ? (
              <Catalog />
            ) : page === "profile" ? (
              <>
                <div className="actions justify-between">
                  <p>{user.email}</p>
                  <button type="button" className="outlineBtn" onClick={logout}>
                    Logout
                  </button>
                </div>
                {!demo && !user.verified && <VerifyEmail />}
                <Form
                  fields={contact}
                  initial={{ name: user.name, mobile: user.mobile }}
                  submit={async (data: any) => {
                    await post("/me", data);
                    await client.invalidateQueries({ queryKey: ["/me"] });
                    saved();
                  }}
                />
                {demo && user.preview ? (
                  <p>
                    Demo profile changes stay in this tab. The demo password is
                    fixed.
                  </p>
                ) : (
                  <>
                    <h3>Change password</h3>
                    <Form
                      fields={{
                        current: ["Current password", "password"],
                        ...pass,
                      }}
                      submit={async (data: any) => {
                        await post("/auth/change", data);
                        location.assign("/");
                      }}
                    />
                  </>
                )}
              </>
            ) : (
              <Management {...{ user, page }} />
            )}
          </>
        )}
      </div>
    </div>
  );
}
