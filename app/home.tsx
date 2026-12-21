import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  ArrowRightLeft,
  CirclePlay,
  Download,
  FileBadge,
  FilePenLine,
  FilePlus2,
  FileText,
  HandHelping,
  Headphones,
  KeyRound,
  ListChecks,
  LogOut,
  Menu,
  Printer,
  ShieldCheck,
  Store,
  UserRound,
  X,
} from "lucide-react";
import Image from "next/image";
import { useState, useEffect } from "react";
import { logout } from "./client";
import { demo } from "./demo";
import { Welcome } from "./welcome";
import styles from "./home.module.css";

const portal = "https://udyamregistration.gov.in/";
const helpDesk = "https://champions.gov.in/";
const login = portal + "Udyam_Login.aspx";
const printUam = portal + "UA/PrintAcknowledgement_Pub.aspx";

const registration = [
  {
    title: "New Registration",
    description: "Register your business as an MSME for the first time.",
    icon: FilePlus2,
    url: "/new-registration",
  },
  {
    title: "UAM Migration",
    description: "Switch from Udyog Aadhaar to Udyam.",
    icon: ArrowRightLeft,
    url: "/uam-migration",
  },
  {
    title: "Assisted UAM",
    description: "Find Assisted UAM Migration on the Udyam portal.",
    icon: HandHelping,
    // The portal lists a direct form that returns 404. Point to its current menu entry.
    url: portal + "#:~:text=Assisted%20UAM%20Migration",
  },
  {
    title: "UAP Registration",
    description: "Use Udyam Assist for an informal micro enterprise.",
    icon: Store,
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
      <i aria-hidden />
      CertifyOne
    </a>
  );
}

export function Header({ user, path }: any) {
  const [open, setOpen] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  return (
    <header id="site-header">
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
          }).map(([url, title]) => (
            <a
              key={url}
              aria-current={path === url ? "page" : undefined}
              href={url}
              onClick={() => setOpen(false)}
            >
              {title}
            </a>
          ))}
          <a className={styles.menuSupport} href={helpDesk}>
            Support
          </a>
        </nav>
        <div className={styles.account}>
          <a className={styles.support} href={helpDesk}>
            <Headphones size={19} aria-hidden />
            Support
          </a>
          {demo && !user && path === "/" ? (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setShowLogin(true);
              }}
            >
              <UserRound size={18} aria-hidden /> Login
            </button>
          ) : (
            <a className="btn" href={user ? "/dashboard" : "/login"}>
              <UserRound size={18} aria-hidden />
              {user ? "Dashboard" : "Login"}
            </a>
          )}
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
      {showLogin && <Welcome onClose={() => setShowLogin(false)} />}
    </header>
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
          sizes="(max-width: 680px) 100vw, 62vw"
        />
      </div>
      <div className={styles.intro}>
        <h1>
          Udyam Registration
          <br />
          <span>Certificate</span>
        </h1>
        <p>
          Register your MSME, migrate a UAM or manage your certificate online.
        </p>
        <div className={styles.actions}>
          <a href="#registration" className="btn">
            Get Started <ArrowDown aria-hidden />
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

export function Services() {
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
            <a key={title} href={url} aria-label={title}>
              <div>
                <span>
                  <Icon aria-hidden />
                </span>
                <ArrowUpRight size={21} aria-hidden />
              </div>
              <h3>{title}</h3>
              <p>{description}</p>
            </a>
          ))}
        </div>
      </section>
      <section id="quick-services" aria-labelledby="quick-title">
        <h2 id="quick-title">Quick Services</h2>
        <div className={styles.quick}>
          {quickServices.map(({ title, icon: Icon, url }) => (
            <a key={title} href={url}>
              <Icon aria-hidden />
              {title}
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
          "Yes. Udyam registration is free. CertifyOne links to government websites where you complete the process. You do not need a CertifyOne account.",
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

export function Home() {
  return (
    <>
      <Hero />
      <Services />
      <How />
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
