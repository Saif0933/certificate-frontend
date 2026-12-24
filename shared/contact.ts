import { z } from "zod";

export const contactEmail = "info@dummy.in";
export const contactForm = z
  .object({
    name: z
      .string()
      .trim()
      .min(1)
      .max(100)
      .regex(/^[^\r\n]+$/),
    email: z.string().trim().email().max(254),
    number: z
      .string()
      .trim()
      .max(25)
      .transform((value) => value.replace(/[ ()-]/g, ""))
      .pipe(z.string().regex(/^\+?[0-9]{10,15}$/)),
  })
  .strict();

export function contactMessage(data: z.output<typeof contactForm>) {
  return [
    `Name: ${data.name}`,
    `Email: ${data.email}`,
    `Number: ${data.number}`,
  ].join("\n");
}
