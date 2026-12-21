import {
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  FileCheck2,
  Headphones,
  LifeBuoy,
  Printer,
  RefreshCw,
  UserRoundCheck,
} from "lucide-react";
import { Announcements } from "./announcements";
import { demo } from "./demo";
import styles from "./support.module.css";

const updates = [
  {
    icon: FileCheck2,
    title: "Review your application",
    text: "Check your business details and make corrections before checkout.",
    link: "Start a registration",
    url: "/new-registration",
  },
  {
    icon: RefreshCw,
    title: "Request changes during migration",
    text: "Choose Yes on the UAM migration form to describe changes in up to 300 words.",
    link: "Open migration form",
    url: "/uam-migration",
  },
  {
    icon: UserRoundCheck,
    title: "Assisted UAM filing",
    text: "Use the assisted form if someone helped you file your original UAM.",
    link: "Open assisted form",
    url: "/assisted-uam",
  },
  {
    icon: Printer,
    title: "Certificate shortcuts",
    text: "Find print, recovery and update options just below the main menu.",
    link: "Browse quick services",
    url: "#quick-services",
  },
];

function UpdateCards({ all = false }: { all?: boolean }) {
  return (
    <ul className={styles.cards}>
      {updates
        .slice(0, all ? updates.length : 2)
        .map(({ icon: Icon, title, text, link, url }) => (
          <li key={url}>
            <a href={url}>
              <Icon aria-hidden />
              <div>
                <h3>{title}</h3>
                <p>{text}</p>
                <span>
                  {link} <ArrowRight size={16} aria-hidden />
                </span>
              </div>
            </a>
          </li>
        ))}
    </ul>
  );
}

export function LatestUpdates() {
  return (
    <section className={styles.latest} aria-labelledby="whats-new" id="updates">
      <div className={styles.heading}>
        <h2 id="whats-new">What’s New</h2>
        <a href="/support/updates">
          View all updates <ArrowRight size={17} aria-hidden />
        </a>
      </div>
      <UpdateCards />
    </section>
  );
}

export function Support({ all = false }: { all?: boolean }) {
  return (
    <div className={styles.screen}>
      <div className={styles.container}>
        <nav className={styles.crumbs} aria-label="Breadcrumb">
          <a href="/">Home</a>
          <ChevronRight size={14} aria-hidden />
          {all ? (
            <>
              <a href="/support">Support</a>
              <ChevronRight size={14} aria-hidden />
              <span aria-current="page">What’s New</span>
            </>
          ) : (
            <span aria-current="page">Support</span>
          )}
        </nav>
        {all ? (
          <>
            <h1>What’s New</h1>
            <Announcements />
            <div className={styles.heading}>
              <h2>CertifyOne updates</h2>
            </div>
            <UpdateCards all />
          </>
        ) : (
          <>
            <h1>How can we help?</h1>
            <p className={styles.subtitle}>
              Find answers about registration, migration and printing your
              certificate.
            </p>
            <div className={styles.help}>
              <div>
                <Headphones size={26} aria-hidden />
                <h2>CertifyOne support</h2>
                <p>
                  {demo
                    ? "Try a support ticket in this browser. Test messages stay on this device."
                    : "Open a ticket or check replies to your earlier requests."}
                </p>
                <a className="btn" href="/dashboard/support">
                  Support tickets <ArrowRight aria-hidden />
                </a>
              </div>
              <div>
                <LifeBuoy size={26} aria-hidden />
                <h2>Official MSME help desk</h2>
                <p>
                  For help with a government application, contact the CHAMPIONS
                  help desk.
                </p>
                <a className="btn outlineBtn" href="https://champions.gov.in/">
                  Visit CHAMPIONS <ArrowUpRight aria-hidden />
                </a>
              </div>
            </div>
          </>
        )}
      </div>
      {!all && <LatestUpdates />}
    </div>
  );
}
