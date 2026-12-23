import { useState } from "react";
import { Form, saved } from "./forms";
import { post, useData, Load } from "./client";
import { ArrowUp, ArrowDown, Trash2 } from "lucide-react";
import { registrationPaths } from "../shared/registration";
import { forms } from "./registration-options";
export function Catalog() {
  const q = useData("/admin/catalog"),
    [s, set] = useState<any>({}),
    [fields, change] = useState<any[]>([]),
    [version, bump] = useState(0);
  const {
    categories = [],
    templates = [],
    services = [],
    kinds = [],
  } = q.data || {};
  function edit(row: any) {
    set(row);
    change(row.certificateFormFields || []);
    bump((n) => n + 1);
  }
  return (
    <Load query={q}>
      <div className="stack">
        {[{}, ...categories].map((c: any) => (
          <details key={c.id || "new"}>
            <summary>{c.name || "Add category"}</summary>
            <Form
              initial={c}
              fields={{ name: "Category name" }}
              submit={async (data: any) => {
                await post("/admin/categories", data);
                saved();
              }}
            />
          </details>
        ))}
        {[{}, ...templates].map((c: any) => (
          <details key={c.id || "new-template"}>
            <summary>{c.title || "Add certificate template"}</summary>
            <Form
              initial={{ ...c, fields: c.fields?.join(",") }}
              fields={{
                title: "Title",
                issuer: "Issuing organization",
                signatory: "Signatory",
                days: ["Valid days", "number", true],
                fields: [
                  "Response keys to print, comma separated",
                  "text",
                  true,
                ],
              }}
              submit={async (data: any) => {
                await post("/admin/templates", {
                  ...data,
                  days: data.days || null,
                  fields: data.fields?.split(",").filter(Boolean) || [],
                });
                saved();
              }}
            />
          </details>
        ))}
        <div className="actions">
          <button onClick={() => edit({})}>New service</button>
          {services.map((v: any) => (
            <button key={v.id} className="outlineBtn" onClick={() => edit(v)}>
              {v.name} · {v.active ? "Active" : "Hidden"}
            </button>
          ))}
        </div>
        {categories.length && templates.length ? (
          <Form
            key={version}
            initial={{ ...s, registrationPath: s.registrationPath ?? "NONE" }}
            fields={{
              name: "Service name",
              code: "Unique code",
              registrationPath: [
                "Checkout form",
                [
                  { id: "NONE", name: "Standard certificate" },
                  ...Object.entries(registrationPaths).map(([id, path]) => ({
                    id,
                    name: forms[path].title + " (private assistance)",
                  })),
                ],
              ],
              categoryId: ["Category", categories],
              templateId: [
                "Template",
                templates.map((v: any) => ({ ...v, name: v.title })),
              ],
              description: ["Description", "textarea"],
              thumbnail: ["Thumbnail URL", "url", true],
              eligibility: "Eligibility",
              instructions: "Instructions",
              processing: "Processing time",
              fee: ["Fee in paise", "number"],
              tax: ["Tax in paise", "number"],
              active: ["Publish service", "checkbox", true],
            }}
            action="Save service"
            submit={async (data: any) => {
              await post("/admin/services", {
                ...data,
                registrationPath:
                  data.registrationPath === "NONE"
                    ? null
                    : data.registrationPath,
                fields,
              });
              saved();
            }}
          >
            <h3>Application fields</h3>
            {fields.map((f, i) => {
              const update = (k: string, v: any) =>
                change(fields.map((x, j) => (i === j ? { ...x, [k]: v } : x)));
              function move(j: number) {
                const list = fields.slice();
                list.splice(i, 1);
                list.splice(j, 0, f);
                change(list);
              }
              return (
                <div key={i} className="panel stack">
                  <div className="gridform">
                    {["key", "label", "min", "max"].map((k) => (
                      <label key={k}>
                        {k}
                        <input
                          required={k === "key" || k === "label"}
                          type={k === "min" || k === "max" ? "number" : "text"}
                          value={f[k] ?? ""}
                          onChange={(e) => update(k, e.target.value || null)}
                        />
                      </label>
                    ))}
                    <label>
                      Field type
                      <select
                        value={f.kind}
                        onChange={(e) => update("kind", e.target.value)}
                      >
                        {kinds.map((k: string) => (
                          <option key={k}>{k}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Choices
                      <input
                        value={f.options.join(",")}
                        onChange={(e) =>
                          update("options", e.target.value.split(","))
                        }
                      />
                    </label>
                  </div>
                  <div className="actions">
                    <label>
                      <input
                        type="checkbox"
                        checked={f.required}
                        onChange={(e) => update("required", e.target.checked)}
                      />
                      Required
                    </label>
                    <button
                      type="button"
                      aria-label="Move up"
                      disabled={!i}
                      onClick={() => move(i - 1)}
                    >
                      <ArrowUp />
                    </button>
                    <button
                      type="button"
                      aria-label="Move down"
                      disabled={i === fields.length - 1}
                      onClick={() => move(i + 1)}
                    >
                      <ArrowDown />
                    </button>
                    <button
                      type="button"
                      aria-label="Remove"
                      onClick={() => change(fields.filter((_, j) => j !== i))}
                    >
                      <Trash2 />
                    </button>
                  </div>
                </div>
              );
            })}
            <button
              type="button"
              className="outlineBtn"
              onClick={() =>
                change([
                  ...fields,
                  { kind: "text", options: [], required: false },
                ])
              }
            >
              Add field
            </button>
          </Form>
        ) : (
          <p>Create a category and a template to start.</p>
        )}
      </div>
    </Load>
  );
}
