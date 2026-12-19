export type Applicant = Record<string, string>;
export type Field = {
  key: string;
  label: string;
  type?: "email" | "tel" | "date" | "year" | "postal" | "textarea";
  required?: boolean;
  max?: number;
  choices?: string[];
  auto?: string;
  wide?: boolean;
};
export const sections: { title: string; fields: Field[] }[] = [
  {
    title: "Applicant",
    fields: [
      {
        key: "name",
        label: "Full name",
        auto: "name",
        required: true,
        max: 100,
      },
      { key: "birthDate", label: "Date of birth", type: "date", auto: "bday" },
      {
        key: "gender",
        label: "Gender",
        choices: ["Female", "Male", "Non-binary", "Other", "Prefer not to say"],
      },
      { key: "nationality", label: "Nationality" },
      { key: "fatherName", label: "Father’s name" },
      { key: "motherName", label: "Mother’s name" },
      { key: "guardian", label: "Guardian’s name" },
      { key: "birthPlace", label: "Place of birth" },
    ],
  },
  {
    title: "Contact information",
    fields: [
      {
        key: "email",
        label: "Email address",
        type: "email",
        auto: "email",
        required: true,
        max: 254,
      },
      {
        key: "mobile",
        label: "Mobile number",
        type: "tel",
        auto: "tel",
        required: true,
        max: 16,
      },
      { key: "alternatePhone", label: "Alternate phone", type: "tel", max: 16 },
      { key: "language", label: "Preferred language" },
      {
        key: "callTime",
        label: "Preferred call time",
        choices: ["Morning", "Afternoon", "Evening", "Any time"],
      },
      { key: "timeZone", label: "Time zone" },
    ],
  },
  {
    title: "Address",
    fields: [
      {
        key: "street",
        label: "House, flat or building",
        auto: "address-line1",
      },
      { key: "locality", label: "Street or locality", auto: "address-line2" },
      { key: "landmark", label: "Landmark" },
      { key: "city", label: "City, town or village", auto: "address-level2" },
      { key: "district", label: "District" },
      { key: "state", label: "State or province", auto: "address-level1" },
      { key: "country", label: "Country", auto: "country-name" },
      {
        key: "postal",
        label: "PIN or postal code",
        auto: "postal-code",
        type: "postal",
        max: 12,
      },
      {
        key: "permanent",
        label: "Permanent address, if different",
        type: "textarea",
        wide: true,
        max: 500,
      },
    ],
  },
  {
    title: "Education and training",
    fields: [
      { key: "qualification", label: "Highest qualification" },
      { key: "institute", label: "School, college or institute" },
      { key: "course", label: "Course or training programme" },
      { key: "subject", label: "Specialisation" },
      { key: "board", label: "Board or university" },
      {
        key: "graduationYear",
        label: "Year of completion",
        type: "year",
        max: 4,
      },
    ],
  },
  {
    title: "Work experience",
    fields: [
      { key: "occupation", label: "Occupation" },
      { key: "employer", label: "Organisation or employer" },
      { key: "designation", label: "Job title" },
      { key: "department", label: "Department" },
      { key: "workStart", label: "Employment start date", type: "date" },
      { key: "workEnd", label: "Employment end date", type: "date" },
    ],
  },
  {
    title: "Certificate request",
    fields: [
      {
        key: "purpose",
        label: "Purpose of certificate",
        type: "textarea",
        wide: true,
        max: 600,
      },
      { key: "event", label: "Programme or event name" },
      { key: "organiser", label: "Organising institution" },
      { key: "startDate", label: "Programme start date", type: "date" },
      { key: "endDate", label: "Programme end date", type: "date" },
    ],
  },
];
export const today = () => new Date().toISOString().slice(0, 10);
export const phonePattern = String.raw`[+]?\d{10,15}`;
export const postalPattern = String.raw`[A-Za-z0-9][A-Za-z0-9 \-]{1,10}[A-Za-z0-9]`;
export const startKeys: Record<string, string> = {
  workEnd: "workStart",
  endDate: "startDate",
};
export function patternFor(f: Field, applicant: Applicant) {
  if (f.type === "tel") return phonePattern;
  if (f.type === "year") return "[0-9]{4}";
  if (f.type === "postal")
    return /^(india|in)$/i.test(applicant.country?.trim())
      ? "[1-9][0-9]{5}"
      : postalPattern;
  if (f.required && !f.type) return String.raw`.*\S.*`;
}
