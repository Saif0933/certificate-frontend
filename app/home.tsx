import {
  ArrowRight,
  ChevronDown,
  Menu,
  LogOut,
  X,
  FileBadge,
  GraduationCap,
  Users,
  BriefcaseBusiness,
  Laptop,
  Phone,
  CreditCard,
  Download,
  CirclePlay,
  CircleCheck,
  ShieldCheck,
  Headphones,
  ArrowUp,
  Mail,
} from "lucide-react";
import { useState, useEffect } from "react";
import { money, useData, Load, logout } from "./client";
import { demo } from "./demo";
export function Header({ user, path }: any) {
  const [open, set] = useState(false);
  return (
    <header id="site-header">
      <div className={user ? "wrap bar signed-in" : "wrap bar"}>
        <a className="brand" href="/">
          <i />
          CertifyOne
        </a>
        <nav className={open ? "open" : ""}>
          {Object.entries({
            "/": "Home",
            "/services": "Certificate Services",
            "/how": "How It Works",
            "/verify": "Verify Certificate",
            "/support": "Support",
          }).map(([url, title]) => (
            <a key={url} className={path === url ? "active" : ""} href={url}>
              {title}
              {url === "/services" && <ChevronDown size={16} />}
            </a>
          ))}
          <div className="actions">
            <a className="btn outlineBtn" href={user ? "/dashboard" : "/login"}>
              {user ? "Dashboard" : "Login"}
            </a>
            <a className="btn" href="/services">
              Apply Now
            </a>
          </div>
        </nav>
        {user && (
          <button type="button" className="outlineBtn logout" onClick={logout}>
            <LogOut size={16} aria-hidden />
            Logout
          </button>
        )}
        <button
          className="burger"
          aria-label="Toggle menu"
          aria-expanded={open}
          onClick={() => set(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
    </header>
  );
}
export function Hero() {
  return (
    <section className="hero">
      <div className="wrap">
        <div className="intro">
          <h1>
            Your certificates.
            <br />
            Made <span>simpler.</span>
          </h1>
          <p>
            {demo
              ? "Try an application, explore demo payments and download a sample certificate."
              : "Apply online, confirm with our team, pay securely and download your certificate."}
          </p>
          <div className="actions">
            <a href="/services" className="btn">
              Explore services <ArrowRight />
            </a>
            <a href="#how" className="btn outlineBtn">
              <CirclePlay />
              How it works
            </a>
          </div>
        </div>
        <div className="photo">
          <div className="badge" aria-label="Example confirmation">
            <FileBadge />
            <div>
              <CircleCheck />
              <b>Certificate Confirmed</b>Your certificate is ready
              <br /> to download.
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
export function Services({ home = false }: { home?: boolean }) {
  const q = useData("/services"),
    [term, set] = useState(() =>
      typeof window === "undefined"
        ? ""
        : new URLSearchParams(location.search).get("q") || "",
    );
  const list = (q.data || []).filter((s: any) =>
    (s.name + " " + s.category.name).toLowerCase().includes(term.toLowerCase()),
  );
  return (
    <section className="wrap services">
      <h2>Our Certificate Services</h2>
      <p>
        {demo
          ? "Select a certificate to preview the PDF or try the application process."
          : "Apply for a range of professional and educational certificates, handled by our team with quick and secure processing."}
      </p>
      {!home && (
        <input
          defaultValue={term}
          type="search"
          placeholder="Search certificate services"
          aria-label="Search certificate services"
          onChange={(e) => set(e.target.value)}
        />
      )}
      <Load query={q}>
        <div className="cards">
          {list.slice(0, home ? 3 : undefined).map((s: any, i: number) => {
            const Icon = [GraduationCap, Users, BriefcaseBusiness][i % 3];
            return (
              <article key={s.id} className={demo ? "gap-4" : undefined}>
                {demo && (
                  <a
                    href={"/services/" + s.code}
                    aria-label={"Preview " + s.name}
                  >
                    <img
                      src={"/samples/" + s.code + ".png"}
                      width="840"
                      height="590"
                      alt=""
                      className="rounded-lg border border-slate-200 w-full"
                    />
                  </a>
                )}
                <div className="flex items-center gap-4">
                  <div className="tile">
                    {s.thumbnail ? <img src={s.thumbnail} alt="" /> : <Icon />}
                  </div>
                  <div>
                    <h3>
                      <a href={"/services/" + s.code}>{s.name}</a>
                    </h3>
                    <p>{s.description}</p>
                  </div>
                </div>
                <div className="price">
                  <div>
                    Application Fee<strong>{money(s.fee + s.tax)}</strong>
                  </div>
                  <a className="btn" href={"/services/" + s.code}>
                    Apply <ArrowRight />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
        {!list.length && <p>No services available.</p>}
        {home && list.length > 3 && <a href="/services">View all services →</a>}
      </Load>
    </section>
  );
}
export function How() {
  return (
    <section className="wrap how" id="how">
      <h2>How It Works</h2>
      <div className="steps">
        {[Laptop, Phone, CreditCard, Download].map((Icon, i) => (
          <div key={i}>
            <Icon />
            <h3>
              {
                [
                  "Apply",
                  demo ? "Review details" : "Call verification",
                  demo ? "Demo payment" : "Secure payment",
                  "Download certificate",
                ][i]
              }
            </h3>
            <p>
              {
                [
                  "Choose a service and submit your application.",
                  demo
                    ? "Check your fictional applicant details."
                    : "Our team will call you to confirm your details.",
                  demo
                    ? "Try a test card or scan a demo QR code."
                    : "Pay the application fee safely online.",
                  demo
                    ? "Download your sample PDF from My certificates."
                    : "Get your verified certificate and download instantly.",
                ][i]
              }
            </p>
            {i < 3 && <ArrowRight />}
          </div>
        ))}
      </div>
    </section>
  );
}
export function FAQ() {
  return (
    <section className="wrap narrow">
      <h2>Frequently Asked Questions</h2>
      {[
        [
          "When do I pay?",
          demo
            ? "After review, choose a demo payment method. No money is charged."
            : "After the verification call, an administrator enables payment in your dashboard.",
        ],
        [
          "Where can I find my certificate?",
          demo
            ? "Open My certificates in your dashboard to download a sample."
            : "Open My certificates after approval and issuance.",
        ],
        [
          "Can I save my progress?",
          "Yes. Save a draft and return through My applications.",
        ],
      ].map(([a, b]) => (
        <details key={a}>
          <summary>{a}</summary>
          {b}
        </details>
      ))}
    </section>
  );
}
export function Home() {
  return (
    <>
      <Hero />
      <Services home />
      <How />
      <section className="wrap narrow center">
        <h2>Everything in one place</h2>
        <p>
          Save drafts, track each review and download your certificates
          privately.
        </p>
        <form action="/services" className="actions">
          <input
            name="q"
            aria-label="Search services"
            placeholder="Search certificate services"
          />
          <button>Search</button>
        </form>
        <a href="/verify" className="btn outlineBtn">
          <ShieldCheck />
          Verify a certificate
        </a>
      </section>
      <FAQ />
    </>
  );
}
export function Footer() {
  const content = useData("/content");
  const links = [
    {
      title: "Services",
      items: [
        ["Browse certificates", "/services"],
        ["How it works", "/how"],
        ["Verify a certificate", "/verify"],
      ],
    },
    {
      title: "My account",
      items: [
        ["Dashboard", "/dashboard"],
        ["My applications", "/dashboard/applications"],
        ["My certificates", "/dashboard/certificates"],
        ["Payment history", "/dashboard/payments"],
      ],
    },
    {
      title: "Help & support",
      items: [
        ["About us", "/about"],
        ["FAQs", "/faq"],
        ["Contact us", "/contact"],
        ["Support tickets", "/dashboard/support"],
      ],
    },
  ];
  return (
    <footer>
      <div className="wrap">
        <div className="foot-help">
          <div className="help-icon">
            <Headphones aria-hidden size={26} />
          </div>
          <div>
            <h3>Need help with your application?</h3>
            <p>
              Ask our team about documents, payments or certificate downloads.
            </p>
          </div>
          <a className="btn" href="/support">
            Get support <ArrowRight aria-hidden />
          </a>
        </div>
        <div className="foot-links">
          <div className="foot-intro">
            <a className="brand" href="/">
              <i />
              CertifyOne
            </a>
            <p>
              Apply for a certificate, track your progress and download it from
              your dashboard.
            </p>
            {content.data?.email && (
              <a className="foot-email" href={"mailto:" + content.data.email}>
                <Mail size={16} aria-hidden />
                {content.data.email}
              </a>
            )}
          </div>
          {links.map(({ title, items }) => (
            <section key={title}>
              <h4>{title}</h4>
              {items.map(([name, href]) => (
                <a key={href} href={href}>
                  {name}
                </a>
              ))}
            </section>
          ))}
        </div>
        <div className="foot-bottom">
          <span>© {new Date().getFullYear()} CertifyOne</span>
          <div>
            <a href="/privacy">Privacy policy</a>
            <a href="/terms">Terms of use</a>
            <a href="/refunds">Refunds & cancellations</a>
          </div>
          <a className="foot-up" href="#site-header" aria-label="Back to top">
            <ArrowUp size={18} aria-hidden />
          </a>
        </div>
      </div>
    </footer>
  );
}
export function Notice() {
  const [msg, set] = useState("");
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function show(e: any) {
      set(e.detail);
      clearTimeout(timer);
      timer = setTimeout(() => set(""), 5500);
    }
    window.addEventListener("notice", show);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("notice", show);
    };
  }, []);
  return msg ? (
    <div role="alert" className="notice" onClick={() => set("")}>
      {msg}
    </div>
  ) : null;
}
