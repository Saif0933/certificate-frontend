"use client";
import { useEffect, useState } from "react";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Clock3,
  CreditCard,
  FileText,
  IndianRupee,
  LogOut,
  RefreshCw,
  Search,
  Users,
  ShieldCheck,
} from "lucide-react";
import { isAxiosError } from "axios";
import { Login } from "../login";
import { client, get, post, logout, money, Load, label } from "../client";
import { Brand, Notice } from "../home";
import { demo } from "../demo";
import {
  orderStatus,
  pageSize,
  type Summary,
  type Account,
  type PaymentRow,
  type PageData,
} from "../../shared/admin";
import {
  Drawer,
  type Selection,
  Badge,
  Identity,
  formatDate,
  amount,
  method,
} from "./details";
import s from "./admin.module.css";

export default function Console() {
  return (
    <QueryClientProvider client={client}>
      <Access />
      <Notice />
    </QueryClientProvider>
  );
}
function AdminLogin() {
  const [staffChallenge, setStaffChallenge] = useState(false);
  return (
    <Login
      admin
      staffChallenge={staffChallenge}
      submit={async (data) => {
        const session = await post("/auth/login", { ...data, adminOnly: true });
        if (session.mfaRequired) {
          setStaffChallenge(true);
          return;
        }
        if (!["ADMIN", "SUPER_ADMIN"].includes(session.role))
          throw Error("Admin access required");
        location.replace("/admin/dashboard");
      }}
    />
  );
}

function Access() {
  const session = useQuery<{ role: string; name: string }>({
    queryKey: ["/me"],
    queryFn: () => get("/me"),
    enabled: !demo,
    refetchOnWindowFocus: true,
  });
  if (demo) return <Overview name="Demo admin" />;
  if (session.isPending)
    return (
      <p className={s.message} role="status">
        Checking admin access…
      </p>
    );
  if (session.isError) {
    if (isAxiosError(session.error) && session.error.response?.status === 401)
      return <AdminLogin />;
    return (
      <main className={s.message}>
        <Brand />
        <h1>Unable to check access</h1>
        <button onClick={() => session.refetch()}>Try again</button>
      </main>
    );
  }
  if (!["ADMIN", "SUPER_ADMIN"].includes(session.data.role))
    return <AdminLogin />;
  return <Overview name={session.data.name} />;
}

const stats = [
  ["users", "Total users", Users],
  ["applications", "Applications", FileText],
  ["collected", "Gross payments", IndianRupee],
  ["pending", "Pending orders", Clock3],
] as const;
type Tab = "users" | "payments";
const filters = {
  users: ["ACTIVE", "INACTIVE", "UNVERIFIED"],
  payments: [
    "REVIEW",
    "AWAITING_APPROVAL",
    "PENDING",
    "SUCCESS",
    "FAILED",
    "REFUNDED",
  ],
};
function Overview({ name }: { name: string }) {
  const [tab, setTab] = useState<Tab>("users");
  const [search, setSearch] = useState("");
  const [q, setQuery] = useState("");
  const [status, setStatus] = useState("ALL");
  const [page, setPage] = useState(1);
  const [selected, select] = useState<Selection | null>(null);
  useEffect(() => {
    if (search.trim() === q) return;
    const t = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(t);
  }, [search, q]);
  const totals = useQuery<Summary>({
    queryKey: ["admin", "summary"],
    refetchInterval: tab === "payments" ? 15000 : false,
    queryFn: async () =>
      demo
        ? (await import("./preview")).summary()
        : get("/admin/records/summary"),
  });
  const results = useQuery<PageData<Account | PaymentRow>>({
    queryKey: ["admin", tab, q, status, page],
    refetchInterval: tab === "payments" ? 15000 : false,
    gcTime: 0,
    queryFn: async ({ signal }) =>
      demo
        ? (await import("./preview")).list(tab, q, status, page)
        : get(
            "/admin/records/" +
              tab +
              "?" +
              new URLSearchParams({ q, status, page: String(page) }),
            signal,
          ),
  });
  const total = results.data?.total ?? 0;
  function reset(next: Tab) {
    setTab(next);
    setPage(1);
    setSearch("");
    setQuery("");
    setStatus("ALL");
  }
  const users = tab === "users";
  const busy = results.isFetching || totals.isFetching;
  return (
    <div className={s.shell}>
      <header className={s.header}>
        <div className={s.wrap}>
          <Brand />
          <span className={s.admin}>
            <ShieldCheck size={16} /> Admin
          </span>
          <div className={s.profile}>
            {demo ? (
              <span className={s.preview}>Sample data</span>
            ) : (
              <span>{name}</span>
            )}
            <a href={demo ? "/" : "/dashboard"}>
              <ArrowLeft size={16} />
              {demo ? "Website" : "Dashboard"}
            </a>
            {!demo && (
              <button aria-label="Log out" onClick={logout}>
                <LogOut size={17} />
              </button>
            )}
          </div>
        </div>
      </header>
      <main className={s.wrap}>
        <div className={s.heading}>
          <div>
            <h1>Admin overview</h1>
            <p>
              {demo
                ? "Preview with fictional users and payments. Includes test screenshots from this browser."
                : "View accounts, applications and payment history."}
            </p>
          </div>
          <button
            onClick={() => {
              totals.refetch();
              results.refetch();
            }}
            disabled={busy}
            aria-label="Refresh records"
          >
            <RefreshCw size={16} />
            <span>Refresh</span>
          </button>
        </div>
        <Load query={totals}>
          <div className={s.stats}>
            {stats.map(([key, title, Icon]) => (
              <div key={key}>
                <span className={s.icon}>
                  <Icon size={21} />
                </span>
                <div>
                  <p>{title}</p>
                  <strong>
                    {totals.data
                      ? key === "collected"
                        ? money(totals.data[key])
                        : totals.data[key].toLocaleString("en-IN")
                      : "—"}
                  </strong>
                </div>
              </div>
            ))}
          </div>
        </Load>
        <section className={s.panel} aria-label="Records">
          <div className={s.tabs}>
            {(["users", "payments"] as const).map((key) => (
              <button
                key={key}
                aria-pressed={tab === key}
                onClick={() => reset(key)}
              >
                {key === "users" ? (
                  <Users size={18} />
                ) : (
                  <CreditCard size={18} />
                )}
                {label(key)}
              </button>
            ))}
          </div>
          <div className={s.tools}>
            <label>
              <Search size={18} />
              <input
                type="search"
                aria-label="Search records"
                placeholder={
                  users
                    ? "Search by name, email, phone or ID"
                    : "Search user, order or payment ID"
                }
                maxLength={120}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <select
              aria-label="Filter by status"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="ALL">All statuses</option>
              {filters[tab].map((f) => (
                <option value={f} key={f}>
                  {f === "REVIEW" ? "Needs review" : label(f)}
                </option>
              ))}
            </select>
          </div>
          <Load query={results}>
            {results.data?.rows.length ? (
              <table className={s.table}>
                <thead>
                  <tr>
                    {(users
                      ? [
                          "User",
                          "Mobile",
                          "Joined",
                          "Applications",
                          "Status",
                          "",
                        ]
                      : ["Order", "User", "Method", "Amount", "Status", ""]
                    ).map((h) => (
                      <th key={h} scope="col">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {results.data.rows.map((row) => {
                    const user =
                      "application" in row ? row.application.user : row;
                    const open = () =>
                      select(
                        "application" in row
                          ? { payment: row }
                          : { id: row.id },
                      );
                    return (
                      <tr key={row.id} onClick={open}>
                        {"application" in row ? (
                          <>
                            <td>
                              <strong>{row.provider}</strong>
                              {row.gateway === "DEMO" && (
                                <small>Demo · No charge</small>
                              )}
                              <small>{formatDate(row.createdAt)}</small>
                            </td>
                            <td>
                              <Identity user={user} />
                            </td>
                            <td data-label="Method">
                              {method(row.payments[0]?.method)}
                            </td>
                            <td data-label="Amount">
                              <strong>
                                {amount(row.amount, row.currency)}
                              </strong>
                            </td>
                            <td data-label="Status">
                              <Badge value={orderStatus(row)} />
                              {row.payments.some(
                                (t) => t.proof && !t.proof.verifiedAt,
                              ) && <small>Needs review</small>}
                              {["PAID_PENDING_APPROVAL", "APPROVED"].includes(
                                row.application.status,
                              ) && (
                                <small>{label(row.application.status)}</small>
                              )}
                            </td>
                          </>
                        ) : (
                          <>
                            <td>
                              <Identity user={row} />
                            </td>
                            <td data-label="Mobile">{row.mobile}</td>
                            <td data-label="Joined">
                              {formatDate(row.createdAt)}
                            </td>
                            <td data-label="Applications">
                              {row.applications}
                            </td>
                            <td data-label="Status">
                              <Badge
                                value={row.active ? "ACTIVE" : "INACTIVE"}
                              />
                            </td>
                          </>
                        )}
                        <td>
                          <button
                            aria-label={
                              "View " +
                              ("application" in row ? row.provider : row.name)
                            }
                            onClick={(e) => {
                              e.stopPropagation();
                              open();
                            }}
                          >
                            View <ChevronRight size={15} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <div className={s.message}>
                <p>No {tab} found.</p>
                {(status !== "ALL" || q || page > 1) && (
                  <button onClick={() => reset(tab)}>Reset filters</button>
                )}
              </div>
            )}
          </Load>
          <div className={s.pager}>
            <span aria-live="polite">
              {total
                ? (page - 1) * pageSize +
                  1 +
                  "–" +
                  Math.min(page * pageSize, total) +
                  " of " +
                  total
                : "0 records"}
            </span>
            <button
              aria-label="Previous page"
              disabled={page === 1 || busy}
              onClick={() => setPage(page - 1)}
            >
              <ChevronLeft size={17} />
            </button>
            <button
              aria-label="Next page"
              disabled={page * pageSize >= total || busy}
              onClick={() => setPage(page + 1)}
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </section>
      </main>
      {selected && <Drawer selected={selected} select={select} />}
    </div>
  );
}
