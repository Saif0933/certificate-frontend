import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Building2,
  ClipboardCheck,
  FileBadge,
  FileCheck2,
  LockKeyhole,
  MapPin,
  ContactRound,
  ShieldCheck,
  PencilLine,
  UploadCloud,
  UserRound,
  UsersRound,
  X,
  type LucideIcon,
} from "lucide-react";
import { demo, demoFee, demoId } from "./demo";
import { money, post, run, useData } from "./client";
import {
  registrationPaths,
  type RegistrationKind,
} from "../shared/registration";
import {
  forms,
  portalUrl,
  type RegistrationPath,
} from "./registration-options";
import districtList from "./districts.json";
import styles from "./registration-form.module.css";
import type { Prisma } from "@prisma/client";
import type { registrationDetails } from "../api/registration-details";

const districts: Record<string, string[]> = districtList;
type Correction = {
  id: string;
  revision: number;
  fields: Record<string, string>;
  reason: string;
};
const SavedFields = createContext<Record<string, string>>({});
const states = Object.keys(districts).sort();
const categories = ["General", "OBC", "SC", "ST"];
const organisations = [
  "Proprietorship",
  "Hindu Undivided Family",
  "Partnership",
  "Co-operative Society",
  "Private Limited Company",
  "Public Limited Company",
  "Self Help Group",
  "Limited Liability Partnership",
  "Society",
  "Trust",
  "Others",
];
const activities = ["Manufacturing", "Services", "Trading"];

// Convert stored enum values and dates back to the labels used by the form.
export function registrationFields(
  application: Prisma.CertificateApplicationGetPayload<{
    include: typeof registrationDetails;
  }>,
) {
  const {
    newRegistration: business,
    uamMigration: migration,
    assistedUam: assisted,
  } = application;
  const contact = business ?? migration ?? assisted;
  if (!contact) return null;
  const fields: Record<string, string> = {
    "Applicant name": contact.applicantName,
    "Email ID": contact.email ?? "",
    "Mobile number": contact.mobile ?? "",
    State: contact.state,
  };
  if (assisted)
    fields["Udyam registration number"] = assisted.udyamRegistrationNumber;
  if (migration) {
    fields["UAM number"] = migration.uamNumber;
    fields["Changes requested"] = migration.changesRequested ? "Yes" : "No";
    fields["Requested updates"] = migration.requestedUpdates ?? "";
  }
  if (business) {
    const option = (items: string[], key: string | null) =>
      items.find(
        (item) =>
          item
            .toUpperCase()
            .replace("CO-OPERATIVE", "COOPERATIVE")
            .replaceAll(" ", "_") === key,
      ) ?? "";
    Object.assign(fields, {
      "Office address": business.officeAddress,
      Pincode: business.pincode,
      District: business.district,
      "Social category": option(categories, business.socialCategory),
      "Type of organisation": option(organisations, business.organisationType),
      "Business name": business.businessName ?? "",
      "Date of commencement of business": business.commencementDate
        ? new Date(business.commencementDate)
            .toISOString()
            .slice(0, 10)
            .split("-")
            .reverse()
            .join("/")
        : "",
      "Main business activity of enterprise": option(
        activities,
        business.mainActivity,
      ),
      "Additional details about business": business.additionalDetails ?? "",
      Male: String(business.maleEmployees),
      Female: String(business.femaleEmployees),
      Other: String(business.otherEmployees),
      Upload: business.uploadName,
    });
  }
  return fields;
}
const limit = 300;
const changeHint =
  "Please share the details to be updated on your Certificate.";

function Required() {
  return (
    <span className={styles.required} aria-hidden>
      {" "}
      *
    </span>
  );
}

function Section({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <section className={styles.section}>
      <h2>
        <Icon size={20} aria-hidden />
        {title}
      </h2>
      {children}
    </section>
  );
}

function Dropdown({
  name,
  options,
  prompt = "--Select--",
  onSelect,
  optional = false,
}: {
  name: string;
  options: string[];
  prompt?: string;
  onSelect?: (value: string) => void;
  optional?: boolean;
}) {
  const saved = useContext(SavedFields);
  return (
    <label>
      {name}
      {!optional && <Required />}
      <select
        name={name}
        required={!optional}
        disabled={!options.length}
        defaultValue={options.includes(saved[name]) ? saved[name] : ""}
        onChange={(e) => onSelect?.(e.target.value)}
      >
        <option value="">{prompt}</option>
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    </label>
  );
}

function StateField({ onSelect }: { onSelect?: (value: string) => void }) {
  return (
    <Dropdown
      name="State"
      options={states}
      prompt="Select State"
      onSelect={onSelect}
    />
  );
}

function Office() {
  const saved = useContext(SavedFields);
  const [state, setState] = useState(saved.State ?? "");
  return (
    <Section title="Office location" icon={MapPin}>
      <div className={styles.three}>
        <label className={styles.full}>
          Office address
          <Required />
          <input
            required
            name="Office address"
            defaultValue={saved["Office address"]}
            autoComplete="street-address"
            pattern={".*\\S.*"}
            placeholder="Building, street and city"
          />
        </label>
        <label>
          Pincode
          <Required />
          <input
            required
            name="Pincode"
            defaultValue={saved.Pincode}
            autoComplete="postal-code"
            inputMode="numeric"
            maxLength={6}
            pattern="[1-9][0-9]{5}"
            title="Enter a six-digit PIN code"
            placeholder="6-digit PIN code"
          />
        </label>
        <StateField onSelect={setState} />
        <Dropdown
          key={state}
          name="District"
          options={districts[state] ?? []}
          prompt="Please select District"
        />
      </div>
    </Section>
  );
}

function Employees() {
  const saved = useContext(SavedFields);
  const [counts, setCounts] = useState([
    saved.Male ?? "",
    saved.Female ?? "",
    saved.Other ?? "",
  ]);
  const total = counts.reduce((sum, value) => sum + Number(value), 0);
  return (
    <Section title="Number of persons employed" icon={UsersRound}>
      <div className={styles.counts}>
        {["Male", "Female", "Other"].map((name, index) => (
          <label key={name}>
            {name}
            <input
              name={name}
              inputMode="numeric"
              placeholder="0"
              value={counts[index]}
              onChange={(e) => {
                const next = e.target.value;
                if (/^\d{0,9}$/.test(next))
                  setCounts(counts.map((v, i) => (i === index ? next : v)));
              }}
            />
          </label>
        ))}
        <label>
          Total
          <input name="Total" readOnly value={total} />
        </label>
      </div>
    </Section>
  );
}

function validateDate(input: HTMLInputElement) {
  const [day, month, year] = input.value.split("/").map(Number);
  const date = new Date(year, month - 1, day);
  const valid =
    date.getDate() === day &&
    date.getMonth() === month - 1 &&
    date.getFullYear() === year;
  input.setCustomValidity(
    !input.value || valid ? "" : "Enter a valid date in dd/mm/yyyy format.",
  );
}

function Business() {
  const saved = useContext(SavedFields);
  const [fileName, setFileName] = useState("");
  return (
    <>
      <Office />
      <Section title="Business details" icon={Building2}>
        <div className={styles.two}>
          <Dropdown name="Social category" options={categories} />
          <Dropdown name="Type of organisation" options={organisations} />
          <label>
            Business name
            <input
              name="Business name"
              defaultValue={saved["Business name"]}
              autoComplete="organization"
              placeholder="Enter business name"
            />
          </label>
          <label>
            Date of commencement of business
            <input
              name="Date of commencement of business"
              defaultValue={saved["Date of commencement of business"]}
              placeholder="dd/mm/yyyy"
              maxLength={10}
              pattern="[0-9]{2}/[0-9]{2}/[0-9]{4}"
              onChange={(e) => validateDate(e.currentTarget)}
            />
          </label>
          <div className={styles.full}>
            <Dropdown
              name="Main business activity of enterprise"
              options={activities}
              optional
            />
          </div>
          <label className={styles.full}>
            Additional details about business
            <textarea
              name="Additional details about business"
              defaultValue={saved["Additional details about business"]}
              rows={3}
              placeholder="Describe your products or services"
            />
          </label>
        </div>
      </Section>
      <Employees />
      <Section title="Supporting document" icon={FileCheck2}>
        <label>
          Upload
          {!saved.Upload && <Required />}
          <span className={styles.upload}>
            <UploadCloud size={26} aria-hidden />
            <span>
              {fileName || saved.Upload || "Choose a file"}
              <small>
                {fileName || saved.Upload
                  ? "Choose another file to replace it"
                  : "No file chosen"}
              </small>
            </span>
            <input
              required={!saved.Upload}
              name="Upload"
              accept=".pdf,.png,.jpg,.jpeg"
              aria-label="Upload"
              type="file"
              onChange={(e) => setFileName(e.target.files?.[0]?.name ?? "")}
            />
          </span>
        </label>
      </Section>
    </>
  );
}

function Migration() {
  const saved = useContext(SavedFields);
  const [answer, setAnswer] = useState(saved["Changes requested"] ?? "");
  const [details, setDetails] = useState(saved["Requested updates"] ?? "");
  const [overflow, setOverflow] = useState(false);
  const count = details.match(/\S+/g)?.length ?? 0;

  return (
    <Section title="Existing certificate" icon={FileBadge}>
      <div className={styles.two}>
        <label>
          UAM number
          <Required />
          <input
            required
            name="UAM number"
            defaultValue={saved["UAM number"]}
            pattern={".*\\S.*"}
            placeholder="Enter your UAM number"
          />
        </label>
        <StateField />
      </div>
      <fieldset className={styles.changes}>
        <legend>
          Do you want to make any changes to the details of your existing
          Udyog/Udyam certificate?
          <Required />
        </legend>
        <div className={styles.radios}>
          {["Yes", "No"].map((option) => (
            <label key={option}>
              <input
                type="radio"
                name="Changes requested"
                value={option}
                required
                checked={answer === option}
                onChange={() => {
                  setAnswer(option);
                  setOverflow(false);
                }}
              />
              {option}
            </label>
          ))}
        </div>
        {answer === "Yes" && (
          <div className={styles.details}>
            <label htmlFor="changes">
              Changes to your certificate
              <Required />
            </label>
            <textarea
              id="changes"
              ref={(box) =>
                box?.setCustomValidity(
                  details.trim() ? "" : "Please describe your changes.",
                )
              }
              name="Requested updates"
              required
              rows={5}
              value={details}
              aria-describedby="word-count"
              placeholder={changeHint}
              onChange={(e) => {
                const value = e.target.value;
                const words = Array.from(value.matchAll(/\S+/g));
                setOverflow(words.length > limit);
                // Preserve the separator after word 300 so typing cannot extend the last word by mistake.
                if (
                  words.length > limit &&
                  (e.target.selectionStart !== value.length ||
                    (count === limit && value.startsWith(details)))
                )
                  return;
                const next =
                  words.length > limit
                    ? value.slice(0, words[limit].index).trimEnd()
                    : value;
                setDetails(next);
              }}
            />
            <p id="word-count" role="status">
              {overflow && (
                <span>Word limit reached. Extra words were not added.</span>
              )}
              {count} / {limit} words
            </p>
          </div>
        )}
      </fieldset>
    </Section>
  );
}

function Agreement({ live }: { live: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <div className={styles.agreement}>
      <label>
        <input
          type="checkbox"
          name="terms"
          value="yes"
          required
          aria-label="I agree to the Terms of Service [Updated]"
        />
        I agree to the
      </label>
      <button type="button" onClick={() => dialog.current?.showModal()}>
        Terms of Service [Updated]
      </button>
      <dialog aria-labelledby="terms-title" ref={dialog}>
        <button
          type="button"
          aria-label="Close terms"
          onClick={() => dialog.current?.close()}
        >
          <X size={20} />
        </button>
        <h2 id="terms-title">Terms of Service</h2>
        <p>
          Use this form to prepare your details for review. Only enter
          information and select documents you have permission to use.
        </p>
        <p>
          {live
            ? "Submitting this form sends your details and selected document to Udyamseva for private assistance. Administrators can review this information and your payment screenshot."
            : "The form details and selected document stay on this page. Test payments and test screenshots are saved in your browser."}{" "}
          Opening the official portal does not transfer them. You must complete
          registration separately on the government website.
        </p>
      </dialog>
    </div>
  );
}

type Contact = { name: string; mobile: string; email: string };

function ApplicantDetails({
  assisted,
  user,
}: {
  assisted: boolean;
  user: Contact;
}) {
  const saved = useContext(SavedFields);
  const applicant = (
    <label>
      Applicant name
      <Required />
      <input
        name="Applicant name"
        defaultValue={user.name}
        required
        autoComplete="name"
        pattern={".*\\S.*"}
        placeholder="Enter full name"
      />
    </label>
  );
  const contact = (
    <>
      <label>
        Mobile number
        {!assisted && <Required />}
        <input
          name="Mobile number"
          defaultValue={user.mobile.replace(/^(?:\+?91)?([6-9]\d{9})$/, "$1")}
          type="tel"
          aria-describedby={assisted ? "otp-note" : undefined}
          required={!assisted}
          autoComplete="tel-national"
          inputMode="numeric"
          maxLength={10}
          pattern="[6-9][0-9]{9}"
          title="Enter a 10-digit mobile number starting with 6, 7, 8 or 9"
          placeholder="10-digit mobile number"
        />
      </label>
      <label>
        Email ID
        {!assisted && <Required />}
        <input
          name="Email ID"
          defaultValue={user.email}
          type="email"
          required={!assisted}
          autoComplete="email"
          placeholder="name@example.com"
        />
      </label>
    </>
  );
  if (!assisted)
    return (
      <Section title="Applicant details" icon={UserRound}>
        <div className={styles.three}>
          {applicant}
          {contact}
        </div>
      </Section>
    );

  return (
    <>
      <Section title="Registration details" icon={FileBadge}>
        <div className={styles.two}>
          <label>
            Udyam registration number
            <Required />
            <input
              name="Udyam registration number"
              defaultValue={saved["Udyam registration number"]}
              required
              autoCapitalize="characters"
              spellCheck={false}
              pattern="UDYAM-[A-Z]{2}-[0-9]{2}-[0-9]{7}"
              placeholder="UDYAM-XX-00-0000000"
              title="Use the format UDYAM-XX-00-0000000"
              onChange={(e) => {
                e.target.value = e.target.value.toUpperCase();
              }}
            />
          </label>
          {applicant}
        </div>
      </Section>
      <Section title="Contact details" icon={ContactRound}>
        <div className={styles.three}>
          {contact}
          <StateField />
        </div>
        <div id="otp-note" className={styles.otp}>
          <ShieldCheck size={21} aria-hidden />
          <p>
            <b>OTP verification</b>The verification OTP will be sent to the
            mobile number listed on your UAM certificate. This form does not
            send an OTP.
          </p>
        </div>
      </Section>
    </>
  );
}

export function RegistrationForm({
  path,
  user,
  correction,
}: {
  path: RegistrationPath;
  user: Contact;
  correction?: Correction;
}) {
  // Dependent fields and local review require the browser event handlers.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const { title, description } = forms[path];
  const portal = portalUrl(path);
  const [busy, setBusy] = useState(false);
  const request = useRef<string | null>(null);
  const [review, setReview] = useState<[string, string][] | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const services = useData(demo || correction ? "" : "/services");
  const service = services.data?.find(
    (s: { registrationPath: RegistrationKind | null }) =>
      s.registrationPath && registrationPaths[s.registrationPath] === path,
  );
  const canPay = demo || !!service;
  const testPayment = demo || service?.paymentMode === "demo";

  async function checkout() {
    if ((!canPay && !correction) || busy || !review || !form.current) return;
    const data = new FormData(form.current);
    setBusy(true);
    await run(async () => {
      request.current ??= demoId();
      let body: FormData | undefined;
      if (!demo) {
        body = new FormData();
        if (correction) {
          body.set("revision", String(correction.revision));
        } else {
          body.set("requestId", request.current);
          body.set("serviceId", service.id);
          body.set("registrationPath", service.registrationPath);
          body.set("amount", String(service.fee + service.tax));
        }
        body.set(
          "fields",
          JSON.stringify({
            ...Object.fromEntries(review),
            terms: data.get("terms"),
          }),
        );
        const file = data.get("Upload");
        if (file instanceof File && file.name) body.set("file", file);
      }
      const application = await post(
        correction
          ? "/registrations/" + correction.id + "/correct"
          : demo
            ? "/applications"
            : "/registrations",
        body ?? {
          registrationPath: path,
          requestId: request.current,
        },
      );
      location.assign("/dashboard/applications/" + application.id);
    }, "");
    setBusy(false);
  }

  function preview(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = Array.from(
      new FormData(e.currentTarget),
      ([key, value]): [string, string] => [
        key,
        typeof value === "string"
          ? value.trim()
          : value.name || correction?.fields.Upload || "",
      ],
    );
    setReview(fields.filter(([key, value]) => key !== "terms" && value));
    heading.current?.focus();
  }

  return (
    <div className={styles.screen}>
      <div className={styles.container}>
        <a href="/#registration" className={styles.back}>
          <ArrowLeft size={17} aria-hidden />
          Registration options
        </a>
        <div className={styles.card}>
          <div className={styles.banner}>
            <h1 ref={heading} tabIndex={-1}>
              {title}
            </h1>
            <p>
              {correction
                ? "Correction requested · " + correction.reason
                : review
                  ? "Check your details before continuing."
                  : description}
            </p>
          </div>
          <form ref={form} hidden={!!review} method="post" onSubmit={preview}>
            <fieldset disabled={!ready} className="min-w-0">
              <SavedFields.Provider value={correction?.fields ?? {}}>
                <ApplicantDetails
                  user={user}
                  assisted={path === "/assisted-uam"}
                />
                {path === "/uam-migration" && <Migration />}
                {path === "/new-registration" && <Business />}
                <div className={styles.bottom}>
                  <Agreement live={!!service || !!correction} />
                  <button type="submit">
                    Review details <ArrowRight size={18} aria-hidden />
                  </button>
                </div>
              </SavedFields.Provider>
            </fieldset>
          </form>
          {review && (
            <>
              <Section title="Review details" icon={ClipboardCheck}>
                <dl className={styles.two}>
                  {review.map(([name, value]) => (
                    <div key={name}>
                      <dt>{name}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
              </Section>
              {services.isError && (
                <p role="alert">
                  Could not load checkout.{" "}
                  <button onClick={() => services.refetch()}>Try again</button>
                </p>
              )}
              {canPay && (
                <div className={styles.payment}>
                  <div>
                    <h3>
                      {testPayment
                        ? "Test checkout"
                        : "Optional private assistance"}
                    </h3>
                    <p>
                      {testPayment
                        ? demo
                          ? "No money will be charged."
                          : "No money will be charged. Your application and document will be saved on the server. Use fictional details only."
                        : "Continuing to payment sends your details and any supporting document to Udyamseva. The fee includes tax."}{" "}
                      Udyam registration is free on the official portal.
                    </p>
                  </div>
                  <strong>
                    {money(demo ? demoFee : service.fee + service.tax)}
                  </strong>
                </div>
              )}
              <div className={styles.bottom}>
                <button
                  disabled={busy}
                  className="outlineBtn"
                  onClick={() => {
                    setReview(null);
                    heading.current?.focus();
                  }}
                >
                  <PencilLine size={17} aria-hidden />
                  Edit details
                </button>
                {!correction && (
                  <a
                    href={portal}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={canPay ? styles.freeLink : "btn"}
                  >
                    Open official portal <ArrowUpRight size={16} aria-hidden />
                  </a>
                )}
                {(canPay || correction) && (
                  <button type="button" disabled={busy} onClick={checkout}>
                    {correction
                      ? busy
                        ? "Submitting…"
                        : "Submit corrections"
                      : busy
                        ? "Opening payment…"
                        : "Continue to payment"}{" "}
                    <ArrowRight size={18} aria-hidden />
                  </button>
                )}
              </div>
            </>
          )}
          <p className={styles.note}>
            <LockKeyhole size={16} aria-hidden />
            {correction
              ? "Submit your changes for review. No additional payment is required."
              : service
                ? "Only continue to payment if you want to submit these details for private assistance."
                : "Your details stay on this page."}{" "}
            Enter them separately on the official portal to complete
            registration.
          </p>
        </div>
      </div>
    </div>
  );
}
