import { useState } from "react";
import { Form, saved } from "./forms";
import { pageSize } from "../shared/admin";
import { useSearchDelay, useData, Load, date, post, run } from "./client";
export function Management({ page, user }: any) {
  const [term, set] = useState(""),
    [offset, skip] = useState(0);
  const query = useSearchDelay(term);
  const current = 1 + offset / pageSize;
  const q = useData(
    (
      {
        users:
          "/admin/users?page=" + current + "&q=" + encodeURIComponent(query),
        audit: "/admin/audit?offset=" + offset,
        settings: "/content",
        notifications: "/notifications",
        support: "/support?page=" + current,
      } as any
    )[page] || "",
  );
  const perms = useData(
    page === "settings" && user.role === "SUPER_ADMIN"
      ? "/admin/permissions"
      : "",
  );
  const rows: any[] = Array.isArray(q.data) ? q.data : (q.data?.rows ?? []);
  if (page === "reports")
    return (
      <a href="/api/admin/export" className="btn">
        Download applications CSV
      </a>
    );
  return (
    <Load query={q}>
      {page === "settings" ? (
        <>
          <h3>Support permissions</h3>
          {perms.data?.map((p: any) => (
            <label key={p.id}>
              <input
                type="checkbox"
                checked={!!p.rolePermissions.length}
                onChange={(e) =>
                  run(() =>
                    post("/admin/permissions", {
                      id: p.id,
                      enabled: e.target.checked,
                    }),
                  )
                }
              />
              {p.name}
            </label>
          ))}
          <Form
            initial={q.data}
            fields={{
              email: ["Support email", "email"],
              contact: ["Contact", "textarea"],
              about: ["About", "textarea"],
              terms: ["Terms", "textarea"],
              privacy: ["Privacy", "textarea"],
              refunds: ["Refund policy", "textarea"],
            }}
            submit={async (data: any) => {
              await post("/admin/settings", data);
              saved();
            }}
          />
        </>
      ) : (
        <>
          {page === "support" && (
            <Form
              fields={{ subject: "Subject", body: ["Message", "textarea"] }}
              action="Open ticket"
              submit={async (data: any) => {
                await post("/support", data);
                saved();
              }}
            />
          )}
          {page === "users" && (
            <input
              placeholder="Search users or roles"
              aria-label="Search users or roles"
              maxLength={120}
              onChange={(e) => {
                set(e.target.value);
                skip(0);
              }}
            />
          )}
          {!rows.length && (
            <p>No {page === "support" ? "support tickets" : page} yet.</p>
          )}
          {rows.map((x: any) => (
            <div key={x.id} className="panel stack">
              {page === "notifications" ? (
                <>
                  <p>
                    {date(x.createdAt)} · {x.message}
                  </p>
                  {!x.read && (
                    <button
                      onClick={() => run(() => post("/notifications/" + x.id))}
                    >
                      Mark read
                    </button>
                  )}
                </>
              ) : page === "audit" ? (
                <p>
                  {date(x.createdAt)} · {x.actor} · {x.action} · {x.target}
                </p>
              ) : page === "users" ? (
                <>
                  <p>
                    {x.name} · {x.email} · {x.role} ·{" "}
                    {x.active ? "Active" : "Disabled"}
                  </p>
                  {x.id !== user.id &&
                    (user.role === "SUPER_ADMIN" || x.role === "USER") && (
                      <details>
                        <summary>Manage account</summary>
                        <Form
                          initial={{
                            active: x.active,
                            ...(user.role === "SUPER_ADMIN"
                              ? { role: x.role }
                              : {}),
                          }}
                          fields={{
                            active: ["Active", "checkbox", true],
                            ...(user.role === "SUPER_ADMIN"
                              ? {
                                  role: [
                                    "Role",
                                    [
                                      "USER",
                                      "SUPPORT_EXECUTIVE",
                                      "ADMIN",
                                      "SUPER_ADMIN",
                                    ],
                                  ],
                                  mfa: [
                                    "New staff TOTP secret (base32)",
                                    "password",
                                    true,
                                  ],
                                }
                              : {}),
                          }}
                          submit={async (data: any) => {
                            await post("/admin/users/" + x.id, data);
                            saved();
                          }}
                        />
                      </details>
                    )}
                </>
              ) : (
                <>
                  <h3>{x.subject}</h3>
                  {x.supportMessages.map((m: any) => (
                    <p key={m.id}>
                      {m.userId === (user.guest ? x.userId : user.id)
                        ? "You"
                        : m.userId === x.userId
                          ? "Applicant"
                          : "Support"}{" "}
                      · {date(m.createdAt)}
                      <br />
                      {m.body}
                    </p>
                  ))}
                  {x.closed ? (
                    "Closed"
                  ) : (
                    <Form
                      fields={{
                        body: ["Reply", "textarea"],
                        closed: ["Close ticket", "checkbox", true],
                      }}
                      action="Send"
                      submit={async (data: any) => {
                        await post("/support", { ...data, id: x.id });
                        saved();
                      }}
                    />
                  )}
                </>
              )}
            </div>
          ))}
          {["users", "support"].includes(page) && (
            <div className="actions">
              {offset > 0 && (
                <button onClick={() => skip(offset - pageSize)}>
                  Previous
                </button>
              )}
              {offset + pageSize < q.data?.total && (
                <button onClick={() => skip(offset + pageSize)}>Next</button>
              )}
            </div>
          )}
          {page === "audit" && (
            <div className="actions">
              {offset > 0 && (
                <button onClick={() => skip(offset - 50)}>Previous</button>
              )}
              {rows.length === 50 && (
                <button onClick={() => skip(offset + 50)}>Next</button>
              )}
            </div>
          )}
        </>
      )}
    </Load>
  );
}
