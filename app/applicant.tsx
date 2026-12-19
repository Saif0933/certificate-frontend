import {
  UserRound,
  Phone,
  MapPin,
  GraduationCap,
  BriefcaseBusiness,
  FileBadge,
} from "lucide-react";
import {
  sections,
  patternFor,
  startKeys,
  today,
  type Applicant,
} from "../shared/applicant";
const icons = [
  UserRound,
  Phone,
  MapPin,
  GraduationCap,
  BriefcaseBusiness,
  FileBadge,
];
export function ApplicantForm({
  value,
  change,
  busy,
}: {
  value: Applicant;
  change: (next: Applicant) => void;
  busy: boolean;
}) {
  return (
    <div className="applicant">
      <p>
        Fields marked * are required. Only share information relevant to your
        certificate. These changes won’t update your profile.
      </p>
      {sections.map(({ title, fields }, i) => {
        const Icon = icons[i];
        return (
          <fieldset key={title} disabled={busy}>
            <legend>
              <span>
                <Icon size={19} aria-hidden />
                {title}
              </span>
            </legend>
            <div className="personal-grid">
              {fields.map((f) => {
                const props = {
                  name: "applicant." + f.key,
                  required: f.required,
                  autoComplete: f.auto || "off",
                  value: value[f.key] ?? "",
                  onChange: (
                    e: React.ChangeEvent<
                      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
                    >,
                  ) => change({ ...value, [f.key]: e.target.value }),
                };
                const date = f.type === "date",
                  year = f.type === "year";
                return (
                  <label key={f.key} className={f.wide ? "full-row" : ""}>
                    {f.label}
                    {f.required ? " *" : ""}
                    {f.choices ? (
                      <select {...props}>
                        <option value="">Select an option</option>
                        {f.choices.map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </select>
                    ) : f.type === "textarea" ? (
                      <textarea {...props} rows={2} maxLength={f.max} />
                    ) : (
                      <input
                        {...props}
                        type={
                          year || f.type === "postal"
                            ? "text"
                            : f.type || "text"
                        }
                        inputMode={year ? "numeric" : undefined}
                        placeholder={year ? "YYYY" : undefined}
                        maxLength={f.max ?? 150}
                        pattern={patternFor(f, value)}
                        title={
                          f.type === "tel"
                            ? "Enter 10 to 15 digits, optionally starting with +"
                            : f.type === "postal"
                              ? "Enter a valid postal code"
                              : undefined
                        }
                        min={
                          date
                            ? value[startKeys[f.key]] || undefined
                            : undefined
                        }
                        max={date ? today() : undefined}
                      />
                    )}
                  </label>
                );
              })}
            </div>
          </fieldset>
        );
      })}
    </div>
  );
}
export function ApplicantSummary({ value }: { value: Applicant }) {
  return (
    <div className="applicant">
      {sections.map(({ title, fields }) => {
        const filled = fields.filter((f) => value[f.key]?.trim());
        return filled.length ? (
          <section key={title}>
            <h4>{title}</h4>
            <dl className="personal-grid">
              {filled.map((f) => (
                <div key={f.key} className={f.wide ? "full-row" : ""}>
                  <dt>{f.label}</dt>
                  <dd>{value[f.key]}</dd>
                </div>
              ))}
            </dl>
          </section>
        ) : null;
      })}
    </div>
  );
}
