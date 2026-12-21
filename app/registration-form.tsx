import { useRef, useState, type FormEvent, type ReactNode } from "react";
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
  PencilLine,
  UploadCloud,
  UserRound,
  UsersRound,
  X,
  type LucideIcon,
} from "lucide-react";
import districtList from "./districts.json";
import styles from "./registration-form.module.css";

const districts: Record<string, string[]> = districtList;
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
  return (
    <label>
      {name}
      {!optional && <Required />}
      <select
        name={name}
        required={!optional}
        disabled={!options.length}
        defaultValue=""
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
  const [state, setState] = useState("");
  return (
    <Section title="Office location" icon={MapPin}>
      <div className={styles.three}>
        <label className={styles.full}>
          Office address
          <Required />
          <input
            required
            name="Office address"
            autoComplete="street-address"
            pattern={".*\\S.*"}
            placeholder="Building, street, locality and city"
          />
        </label>
        <label>
          Pincode
          <Required />
          <input
            required
            name="Pincode"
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
  const [counts, setCounts] = useState(["", "", ""]);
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
              autoComplete="organization"
              placeholder="Enter business name"
            />
          </label>
          <label>
            Date of commencement of business
            <input
              name="Date of commencement of business"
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
          <Required />
          <span className={styles.upload}>
            <UploadCloud size={26} aria-hidden />
            <span>
              {fileName || "Choose a file"}
              <small>
                {fileName
                  ? "Choose another file to replace it"
                  : "No file chosen"}
              </small>
            </span>
            <input
              required
              name="Upload"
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
  const [answer, setAnswer] = useState("");
  const [details, setDetails] = useState("");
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
                // Keep existing text intact if the user inserts words in the middle.
                if (
                  words.length > limit &&
                  e.target.selectionStart !== value.length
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

function Agreement() {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <div className={styles.agreement}>
      <label>
        <input
          type="checkbox"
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
          CertifyOne does not save or transmit these entries or the file.
          Opening the official portal does not transfer them. You must complete
          registration separately on the government website.
        </p>
      </dialog>
    </div>
  );
}

export function RegistrationForm({ migration }: { migration: boolean }) {
  const title = migration ? "UAM Migration" : "New Registration";
  const portal =
    "https://udyamregistration.gov.in/" +
    (migration ? "UdyamRegistrationExist.aspx" : "UdyamRegistration.aspx");
  const [review, setReview] = useState<[string, string][] | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  function preview(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = Array.from(
      new FormData(e.currentTarget),
      ([key, value]): [string, string] => [
        key,
        typeof value === "string" ? value.trim() : value.name,
      ],
    );
    setReview(fields.filter(([, value]) => value));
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
              {review
                ? "Review your details before opening the official portal."
                : migration
                  ? "Prepare your Udyog Aadhaar details for migration to Udyam."
                  : "Prepare your business details for Udyam registration."}
            </p>
          </div>
          <form hidden={!!review} method="post" onSubmit={preview}>
            <Section title="Applicant details" icon={UserRound}>
              <div className={styles.three}>
                <label>
                  Applicant name
                  <Required />
                  <input
                    name="Applicant name"
                    required
                    autoComplete="name"
                    pattern={".*\\S.*"}
                    placeholder="Enter full name"
                  />
                </label>
                <label>
                  Mobile number
                  <Required />
                  <input
                    name="Mobile number"
                    type="tel"
                    required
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
                  <Required />
                  <input
                    name="Email ID"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="name@example.com"
                  />
                </label>
              </div>
            </Section>
            {migration ? <Migration /> : <Business />}
            <div className={styles.bottom}>
              <Agreement />
              <button type="submit">
                Review details <ArrowRight size={18} aria-hidden />
              </button>
            </div>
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
              <div className={styles.bottom}>
                <button
                  className="outlineBtn"
                  onClick={() => {
                    setReview(null);
                    heading.current?.focus();
                  }}
                >
                  <PencilLine size={17} aria-hidden />
                  Edit details
                </button>
                <a
                  href={portal}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn"
                >
                  Open official portal <ArrowUpRight aria-hidden />
                </a>
              </div>
            </>
          )}
          <p className={styles.note}>
            <LockKeyhole size={16} aria-hidden />
            Your details stay on this page. Enter them separately on the
            official portal to complete registration.
          </p>
        </div>
      </div>
    </div>
  );
}
