import { Button } from "./ui/button";
import { useState } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { Form, pass, contact, saved } from "./forms";
import { Catalog } from "./catalog";
import Application, { Download } from "./application";
import { useData, post, run, label, date, money, Load, logout } from "./client";
import { Management } from "./management";
import { demo } from "./demo";
import { Sample, SampleGallery } from "./samples";
function Overview({ rows, admin }: any) {
  const q = useData(admin ? "/admin/stats" : "");
  const count = (s: string) => rows.filter((r: any) => r.status === s).length;
  const stats = q.data?.stats || {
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
      .flatMap((r: any) => r.issuedCertificates)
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
          <ResponsiveContainer height={280} width="100%">
            <LineChart data={q.data?.trends}>
              <XAxis dataKey="day" />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Legend />
              {["applications", "payments", "certificates"].map((k, i) => (
                <Line
                  key={k}
                  dataKey={k}
                  stroke={["#0047ff", "#008466", "#9144cc"][i]}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </Load>
      )}
      <h3>Recent activity</h3>
    </>
  );
}

function Records({ rows, page, user }: any) {
  const [term, search] = useState(""),
    [status, filter] = useState(""),
    [reverse, sort] = useState(false),
    [offset, set] = useState(0);
  const owner = user.role === "USER",
    admin = ["ADMIN", "SUPER_ADMIN"].includes(user.role);
  let list = rows.filter(
    (a: any) =>
      (!status || a.status === status) &&
      (a.number + " " + a.snapshot.name)
        .toLowerCase()
        .includes(term.toLowerCase()),
  );
  if (reverse) list.reverse();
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
        <Overview rows={rows} admin={admin} />
      ) : (
        <div className="gridform">
          <input
            type="search"
            placeholder="Search applications"
            aria-label="Search"
            onChange={(e) => {
              search(e.target.value);
              set(0);
            }}
          />
          <select
            aria-label="Status"
            onChange={(e) => {
              filter(e.target.value);
              set(0);
            }}
          >
            <option value="">All statuses</option>
            {Array.from(new Set<string>(rows.map((a: any) => a.status))).map(
              (s) => (
                <option key={s} value={s}>
                  {label(s)}
                </option>
              ),
            )}
          </select>
          <button className="outlineBtn" onClick={() => sort(!reverse)}>
            {reverse ? "Oldest first" : "Newest first"}
          </button>
        </div>
      )}
      {!list.length && <p>No records found.</p>}
      {list
        .slice(offset, offset + (page === "overview" ? 4 : 10))
        .map(
          ({
            id,
            number,
            snapshot,
            status,
            submitted,
            p,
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
                  {!demo && p.status === "SUCCESS" && (
                    <Download
                      title="Receipt"
                      path={"/payments/" + p.id + "/receipt"}
                    />
                  )}
                  {admin && p.refund?.status === "REQUESTED" && (
                    <button
                      onClick={() =>
                        confirm("Request full refund?") &&
                        run(() => post("/refunds/" + p.refund.id))
                      }
                    >
                      Process refund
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
      {page !== "overview" && (
        <div className="actions">
          {offset > 0 && (
            <button onClick={() => set(offset - 10)}>Previous</button>
          )}
          {offset + 10 < list.length && (
            <button onClick={() => set(offset + 10)}>Next</button>
          )}
        </div>
      )}
    </>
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
    "notifications",
    "profile",
    "support",
  ];
  const q = useData(records.includes(page) && !appId ? "/applications" : "");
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
        <b>{user.name}</b>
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
        <button onClick={logout}>Log out</button>
      </aside>
      <div className="stack">
        {appId ? (
          <Application {...{ user, appId }} />
        ) : (
          <>
            {page === "support" ? (
              <div className="actions justify-between">
                <h1>Support</h1>
                <a className="btn outlineBtn" href="/support/updates">
                  View all updates
                </a>
              </div>
            ) : (
              <h1>{label(page)}</h1>
            )}
            {records.includes(page) ? (
              <Load query={q}>
                {demo &&
                page === "certificates" &&
                !q.data?.some((row: any) => row.issuedCertificates.length) ? (
                  <SampleGallery />
                ) : (
                  <Records rows={q.data || []} {...{ page, user }} />
                )}
                {page === "overview" && (
                  <Management page="notifications" user={user} />
                )}
              </Load>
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
                <Form
                  fields={contact}
                  initial={{ name: user.name, mobile: user.mobile }}
                  submit={async (data: any) => {
                    await post("/me", data);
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
                        location.assign("/login");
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
