import { useState, type FormEvent } from "react";
import { Clock3, Mail, Phone, Send, UserRound } from "lucide-react";
import { isAxiosError } from "axios";
import { contactEmail, contactForm, contactMessage } from "../shared/contact";
import { post, useData } from "./client";
import { demo } from "./demo";
import styles from "./contact.module.css";

const phone = process.env.NEXT_PUBLIC_CONTACT_NUMBER?.replace(/\D/g, "") || "";
const whatsapp =
  process.env.NEXT_PUBLIC_WHATSAPP_NUMBER?.replace(/\D/g, "") || phone;

export function FloatingContact() {
  return (
    <div className={styles.floating}>
      <a
        className={styles.whatsapp}
        href={
          whatsapp
            ? "https://wa.me/" + whatsapp
            : "https://wa.me/?text=Hello%2C%20I%20need%20help%20with%20Udyam%20registration."
        }
        target="_blank"
        rel="noopener noreferrer"
        aria-label="WhatsApp"
        title="WhatsApp"
      >
        <svg viewBox="0 0 32 32" width="30" height="30" fill="none" aria-hidden>
          <path
            d="M4.7 22.1a13 13 0 1 1 5 5L3 29l1.7-6.9Z"
            stroke="currentColor"
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          <path
            fill="currentColor"
            d="M11 8.6c.6 0 1 0 1.3.7l1.6 3.7c.2.5 0 .9-.3 1.2l-1.2 1.4c1.3 2.4 3 3.8 5.3 4.7l1.6-2c.3-.4.7-.4 1.1-.2l3.4 1.6c.5.3.5.6.4 1.2-.3 2-2.2 3.3-4 3.2-3.1-.3-6.6-2.4-9.2-5.4-2-2.2-3.4-4.7-3.1-7.1.2-1.4 1.6-3.1 3.1-3Z"
          />
        </svg>
      </a>
      <a
        className={styles.call}
        href={phone ? "tel:+" + phone : "tel:"}
        aria-label="Call us"
        title="Call us"
      >
        <Phone size={22} fill="currentColor" aria-hidden />
      </a>
    </div>
  );
}

const fields = [
  {
    name: "name",
    title: "Name",
    type: "text",
    icon: UserRound,
    hint: "Your full name",
    max: 100,
  },
  {
    name: "email",
    title: "Email",
    type: "email",
    icon: Mail,
    hint: "you@example.com",
    max: 254,
  },
  {
    name: "number",
    title: "Number",
    type: "tel",
    icon: Phone,
    hint: "Your phone number",
    max: 25,
  },
] as const;

export function Contact() {
  const content = useData(demo ? "" : "/content");
  const email = demo ? contactEmail : content.data?.email;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const result = contactForm.safeParse(
      Object.fromEntries(new FormData(form)),
    );
    if (!result.success) {
      const issue = String(result.error.issues[0].path[0]);
      setError(
        issue === "number"
          ? "Enter a phone number with 10 to 15 digits."
          : issue === "email"
            ? "Enter a valid email address."
            : "Enter your name.",
      );
      form.querySelector<HTMLInputElement>(`input[name="${issue}"]`)?.focus();
      return;
    }
    setError("");
    if (demo) {
      location.href =
        "mailto:" +
        contactEmail +
        "?subject=Udyamseva%20contact%20request&body=" +
        encodeURIComponent(contactMessage(result.data));
      setMessage(
        "Finish sending in your email app. If it didn’t open, email us directly at " +
          contactEmail +
          ".",
      );
      return;
    }
    setBusy(true);
    try {
      const { emailed } = await post("/contact", result.data);
      form.reset();
      setMessage(
        emailed
          ? "Thank you! Your contact request has been sent."
          : "Your request was saved. Email delivery is unconfirmed. For urgent help, email us directly.",
      );
    } catch (error) {
      setError(
        isAxiosError(error) && error.response?.status === 429
          ? "Too many requests. Please try again in a minute."
          : "Unable to send your request. Please try again or email us directly.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className={styles.screen}>
      <div className={styles.card}>
        <div className={styles.info}>
          <h1>Get in touch</h1>
          <p>We are here to help you!</p>
          <div className={styles.detail}>
            <Mail aria-hidden />
            <div>
              <h2>Contact us</h2>
              {email ? (
                <a href={"mailto:" + email}>Email: {email}</a>
              ) : (
                <span>
                  Use the contact form or{" "}
                  <a href="/dashboard/support">open a support ticket</a>.
                </span>
              )}
            </div>
          </div>
          <div className={styles.detail}>
            <Clock3 aria-hidden />
            <div>
              <h2>Our hours</h2>
              <p>MON–FRI: 10:00 – 18:00</p>
            </div>
          </div>
        </div>
        <form
          className={styles.form}
          onSubmit={submit}
          method="post"
          onInput={() => {
            setError("");
            setMessage("");
          }}
        >
          <h2>Contact form</h2>
          {!demo && <p>We save your contact details to respond to your request.</p>}
          {fields.map(({ name, title, type, icon: Icon, hint, max }) => (
            <label key={name}>
              {title}
              <span>
                <Icon size={18} aria-hidden />
                <input
                  required
                  type={type}
                  name={name}
                  autoComplete={type === "tel" ? "tel" : name}
                  placeholder={hint}
                  maxLength={max}
                  readOnly={busy}
                />
              </span>
            </label>
          ))}
          <button type="submit" disabled={busy}>
            {busy ? "Sending…" : "Send"} <Send size={18} aria-hidden />
          </button>
          {message && <p role="status">{message}</p>}
          {error && <p role="alert">{error}</p>}
        </form>
      </div>
    </section>
  );
}
