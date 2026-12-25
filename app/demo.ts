export const demo = process.env.NEXT_PUBLIC_STATIC_DEMO === "true";
export const demoLogin = {
  email: "demo@example.com",
  password: "DemoPass1234",
};

export const demoMethods = ["UPI", "Debit Card", "Credit Card"] as const;
export const demoFee = 49900;
export const services = ["Graduation", "Participation", "Experience"].map(
  (title, index) => ({
    id: title.toLowerCase(),
    code: title.toLowerCase(),
    name: title + " Certificate",
    category: { name: title === "Experience" ? "Professional" : "Education" },
    description:
      "Preview a " + title.toLowerCase() + " certificate application.",
    eligibility: "Demo applicants",
    instructions:
      "Use fictional information. After demo payment you can download a sample PDF.",
    processing: "Instant demo",
    sampleNumber: "SAMPLE-00" + (index + 1),
    fee: demoFee,
    tax: 0,
    certificateFormFields: [],
  }),
);

// Local test records also need IDs on phones accessing a LAN preview over HTTP.
export function demoId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}
