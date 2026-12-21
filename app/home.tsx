import {
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  CirclePlay,
  Download,
  FileBadge,
  FilePenLine,
  FileText,
  Headphones,
  KeyRound,
  ListChecks,
  LogOut,
  Menu,
  Printer,
  ShieldCheck,
  UserRound,
  X,
} from "lucide-react";
import Image from "next/image";
import { useState, useEffect, useRef } from "react";
import { LatestUpdates } from "./support";
import { logout } from "./client";
import {
  NewDocument,
  Migration,
  Assistance,
  Enterprise,
} from "./service-icons";
import styles from "./home.module.css";

const portal = "https://udyamregistration.gov.in/";
const helpDesk = "https://champions.gov.in/";
const login = portal + "Udyam_Login.aspx";
const printUam = portal + "UA/PrintAcknowledgement_Pub.aspx";

const registration = [
  {
    title: "New Registration",
    description: "Register your business as an MSME for the first time.",
    icon: NewDocument,
    url: "/new-registration",
  },
  {
    title: "UAM Migration",
    description: "Switch from Udyog Aadhaar to Udyam.",
    icon: Migration,
    url: "/uam-migration",
  },
  {
    title: "Assisted UAM",
    description: "Migrate a UAM originally filed with assistance.",
    icon: Assistance,
    url: "/assisted-uam",
  },
  {
    title: "UAP Registration",
    description: "Use Udyam Assist for an informal micro enterprise.",
    icon: Enterprise,
    url: "https://udyamassist.gov.in/",
  },
];

// The portal shares one sign-in for Udyam changes and one print form for both UAM documents.
const quickServices = [
  { title: "Print Certificate", icon: Printer, url: login },
  { title: "Print UAM Certificate", icon: FileBadge, url: printUam },
  { title: "Print UAM Application", icon: FileText, url: printUam },
  {
    title: "Forgot UAM Number",
    icon: KeyRound,
    url: portal + "ForgotRegNo.aspx",
  },
  { title: "Update/Cancel Registration", icon: FilePenLine, url: login },
];

function Brand() {
  return (
    <a className="brand" href="/">
      <svg viewBox="0 0 48 48" fill="none" aria-hidden>
        <path
          d="M39 34a18 18 0 1 1 -3-23"
          stroke="currentColor"
          strokeWidth="8"
          strokeLinecap="round"
        />
        <path
          d="m18 22 7 7 18-18"
          stroke="#ffbf11"
          strokeWidth="7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span>
        Certify<b>One</b>
      </span>
    </a>
  );
}

export function Header({ user, path, onLogin }: any) {
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!open) return;
    header.current
      ?.querySelector<HTMLAnchorElement>("nav a")
      ?.focus({ preventScroll: true });
    const desktop = window.matchMedia("(min-width: 961px)");
    const closeMenu = () => setOpen(false);
    desktop.addEventListener("change", closeMenu);
    function closeOutside(event: Event) {
      if (!header.current?.contains(event.target as Node)) setOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        menuButton.current?.focus();
      }
    }
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);
    document.addEventListener("keydown", escape);
    return () => {
      desktop.removeEventListener("change", closeMenu);
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("focusin", closeOutside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  return (
    <header id="site-header" ref={header}>
      <div className={styles.bar}>
        <Brand />
        <nav
          id="site-nav"
          aria-label="Main"
          className={open ? styles.open : undefined}
        >
          {Object.entries({
            "/": "Home",
            "/#registration": "Registration",
            "/#quick-services": "Quick Services",
            "/#how": "How It Works",
            "/#faq": "FAQs",
            "/support": "Support",
          }).map(([url, title]) => (
            <a
              key={url}
              aria-current={
                path === url
                  ? "page"
                  : url === "/support" && path === "/support/updates"
                    ? "location"
                    : undefined
              }
              className={url === "/support" ? styles.support : undefined}
              href={url}
              onClick={() => setOpen(false)}
            >
              {url === "/support" && <Headphones size={18} aria-hidden />}
              {title}
            </a>
          ))}
        </nav>
        <div className={styles.account}>
          <a
            className="btn"
            href={user ? "/dashboard" : "/login"}
            aria-label={user ? "Dashboard" : "Login"}
            aria-haspopup={onLogin ? "dialog" : undefined}
            onClick={
              onLogin
                ? (event) => {
                    event.preventDefault();
                    setOpen(false);
                    onLogin();
                  }
                : undefined
            }
          >
            <UserRound size={18} aria-hidden />
            <span>{user ? "Dashboard" : "Login"}</span>
          </a>
          {user && (
            <button
              type="button"
              className="outlineBtn"
              aria-label="Logout"
              title="Logout"
              onClick={logout}
            >
              <LogOut size={17} aria-hidden />
            </button>
          )}
          <button
            type="button"
            ref={menuButton}
            className={styles.burger}
            aria-label="Toggle menu"
            aria-controls="site-nav"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  );
}

type ServiceAccess = { requireLogin?: (service: string) => void };

function serviceLink(url: string, requireLogin: ServiceAccess["requireLogin"]) {
  if (!requireLogin) return { href: url };
  return {
    href: "/login",
    "aria-haspopup": "dialog" as const,
    onClick(event: React.MouseEvent<HTMLAnchorElement>) {
      event.preventDefault();
      requireLogin(url);
    },
  };
}

export function QuickServices({ requireLogin }: ServiceAccess) {
  const strip = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });

  useEffect(() => {
    const row = strip.current!;
    function update() {
      const start = row.scrollLeft < 1;
      const end = row.scrollLeft + row.clientWidth >= row.scrollWidth - 1;
      setEdges((old) =>
        old.start === start && old.end === end ? old : { start, end },
      );
    }
    const observer = new ResizeObserver(update);
    observer.observe(row);
    row.addEventListener("scroll", update);
    update();
    return () => {
      observer.disconnect();
      row.removeEventListener("scroll", update);
    };
  }, []);

  function scroll(direction: number) {
    const row = strip.current!;
    row.scrollBy({ left: direction * row.clientWidth * 0.8 });
  }

  return (
    <section
      id="quick-services"
      className={styles.ribbon}
      aria-label="Quick Services"
    >
      <button
        type="button"
        aria-label="Previous quick services"
        onClick={() => scroll(-1)}
        disabled={edges.start}
      >
        <ChevronLeft size={19} />
      </button>
      <div className={styles.quick} ref={strip}>
        {quickServices.map(({ title, icon: Icon, url }) => (
          <a key={title} {...serviceLink(url, requireLogin)}>
            <Icon aria-hidden size={19} />
            {title}
          </a>
        ))}
      </div>
      <button
        type="button"
        aria-label="Next quick services"
        onClick={() => scroll(1)}
        disabled={edges.end}
      >
        <ChevronRight size={19} />
      </button>
    </section>
  );
}

function Hero() {
  return (
    <section className={styles.hero}>
      <div className={styles.photo}>
        <Image
          src="/hero.png"
          alt=""
          fill
          preload
          sizes="(max-width: 680px) 100vw, 54vw"
        />
      </div>
      <div className={styles.intro}>
        <h1>
          Udyam Registration
          <br />
          <span>
            Certificate
            <svg viewBox="0 0 300 19" preserveAspectRatio="none" aria-hidden>
              <path
                d="M1 15Q115 -11 291 10L300 15Q135 3 4 19Z"
                fill="currentColor"
              />
            </svg>
          </span>
        </h1>
        <p>
          Register your MSME, migrate a UAM or manage your certificate online.
        </p>
        <div className={styles.actions}>
          <a href="#registration" className="btn">
            Get Started <ArrowRight aria-hidden />
          </a>
          <a href="#how" className="btn outlineBtn">
            <CirclePlay aria-hidden />
            How It Works
          </a>
        </div>
      </div>
    </section>
  );
}

export function Services({ requireLogin }: ServiceAccess) {
  return (
    <div className={styles.services}>
      <section id="registration" aria-labelledby="registration-title">
        <div className={styles.heading}>
          <h2 id="registration-title">Registration Options</h2>
          <a href={portal}>
            <ShieldCheck size={18} aria-hidden />
            Free on the official portal
          </a>
        </div>
        <div className={styles.choices}>
          {registration.map(({ title, description, icon: Icon, url }) => (
            <a
              key={title}
              {...serviceLink(url, requireLogin)}
              aria-label={title}
            >
              <div>
                <Icon />
                <ArrowUpRight size={19} aria-hidden />
              </div>
              <h3>{title}</h3>
              <p>{description}</p>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}

export function How() {
  return (
    <section className={styles.how} id="how">
      <h2>How It Works</h2>
      <ol>
        {[
          {
            icon: ListChecks,
            title: "Choose a service",
            text: "Select the registration option that fits your business.",
          },
          {
            icon: ShieldCheck,
            title: "Verify your details",
            text: "Follow the identity checks on the official portal.",
          },
          {
            icon: FilePenLine,
            title: "Submit the form",
            text: "Review your business details before you submit.",
          },
          {
            icon: Download,
            title: "Get your certificate",
            text: "Once issued, use Print Certificate to save a copy.",
          },
        ].map(({ icon: Icon, title, text }) => (
          <li key={title}>
            <Icon aria-hidden />
            <h3>{title}</h3>
            <p>{text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function FAQ() {
  return (
    <section className="wrap narrow" id="faq">
      <h2>Frequently Asked Questions</h2>
      {[
        [
          "Is Udyam registration free?",
          "Yes. Sign in to use the forms on CertifyOne. You can complete Udyam registration for free on the government portal.",
        ],
        [
          "Which UAM migration option should I choose?",
          "Choose Assisted UAM if your Udyog Aadhaar Memorandum (UAM) was filed through assisted filing. If the assisted form is unavailable, use Get support below to contact the MSME help desk. For a self-filed UAM, choose UAM Migration.",
        ],
        [
          "How can I print my certificate?",
          "Under Quick Services, choose Print Certificate and sign in using your Udyam registration number. For an older Udyog Aadhaar certificate, choose Print UAM Certificate.",
        ],
        [
          "What if I forgot my registration number?",
          "Select Forgot UAM Number under Quick Services. Choose Udyam or UAM on the portal and follow the verification steps.",
        ],
      ].map(([question, answer]) => (
        <details key={question}>
          <summary>{question}</summary>
          <p className="mt-3">{answer}</p>
        </details>
      ))}
    </section>
  );
}

export function Home({ requireLogin }: ServiceAccess) {
  return (
    <>
      <Hero />
      <Services requireLogin={requireLogin} />
      <How />
      <LatestUpdates />
      <FAQ />
    </>
  );
}

export function Footer() {
  const links = [
    {
      title: "Registration",
      items: registration.map(({ title, url }) => [title, url]),
    },
    {
      title: "Certificate",
      items: [
        ["Print certificate", login],
        ["Print UAM documents", printUam],
        ["Recover your number", portal + "ForgotRegNo.aspx"],
        ["Update or cancel", login],
      ],
    },
    {
      title: "Help & support",
      items: [
        ["How it works", "/#how"],
        ["FAQs", "/#faq"],
        ["What’s New", "/support/updates"],
        ["Support", "/support"],
        ["Contact us", "/contact"],
        ["My account", "/dashboard"],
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
            <h3>Need help with Udyam registration?</h3>
            <p>Contact the MSME help desk through the CHAMPIONS portal.</p>
          </div>
          <a className="btn" href={helpDesk}>
            Get support <ArrowRight aria-hidden />
          </a>
        </div>
        <div className="foot-links">
          <div className="foot-intro">
            <Brand />
            <p>
              CertifyOne is an independent guide. Registration is free on the
              official Udyam portal.
            </p>
          </div>
          {links.map(({ title, items }) => (
            <section key={title}>
              <h4>{title}</h4>
              {items.map(([name, href]) => (
                <a key={name} href={href}>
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
