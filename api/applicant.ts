import { z } from "zod";
import { sections, patternFor, today, startKeys } from "../shared/applicant";

const fields = sections.flatMap((section) => section.fields);
export const draftApplicant = z.object(
  Object.fromEntries(
    fields.map((f) => [
      f.key,
      z
        .string()
        .trim()
        .max(f.max ?? 150)
        .optional(),
    ]),
  ),
);
export const completeApplicant = draftApplicant.superRefine((raw, ctx) => {
  const data = raw as Record<string, string>;
  for (const f of fields) {
    const v = data[f.key];
    const error = (message: string) =>
      ctx.addIssue({ code: "custom", path: [f.key], message });
    if (!v) {
      if (f.required) error("Enter " + f.label.toLowerCase());
      continue;
    }
    const pattern = patternFor(f, data);
    if (pattern && !new RegExp("^(?:" + pattern + ")$").test(v))
      error("Check " + f.label.toLowerCase());
    if (f.type === "email" && !z.string().email().safeParse(v).success)
      error("Enter a valid email address");
    if (f.choices && !f.choices.includes(v)) error("Choose a valid option");
    if (f.type === "date") {
      if (!z.string().date().safeParse(v).success || v > today())
        error("Enter a valid date up to today");
      const start = data[startKeys[f.key]];
      if (start && v < start)
        error("End date must be on or after the start date");
    }
    if (f.type === "year" && (+v < 1900 || +v > Number(today().slice(0, 4))))
      error("Enter a valid completion year");
  }
});
