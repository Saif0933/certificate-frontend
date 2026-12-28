"use client";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { QueryClientProvider } from "@tanstack/react-query";
import { client, useData } from "../client";
import {
  Header,
  QuickServices,
  Home,
  Services,
  FAQ,
  How,
  Footer,
  SiteCredit,
  Notice,
} from "../home";
import { Auth, Info, Service, Verify } from "../forms";
import { isRegistrationPath } from "../registration-options";
import dynamic from "next/dynamic";
import { Updates } from "../support";
import { Contact } from "../contact";
import { SOP } from "../sop";
import { TrackApplication } from "../track-application";
import { Welcome } from "../welcome";
const loading = () => (
  <div className="wrap py-8" role="status">
    Loading…
  </div>
);
const Dashboard = dynamic(() => import("../dashboard"), { loading });
const RegistrationForm = dynamic(
  () => import("../registration-form").then((m) => m.RegistrationForm),
  { loading },
);
function Portal() {
  const [login, setLogin] = useState<{ service?: string } | null>({});
  const path = usePathname(),
    [, page, code, key] = path.split("/"),
    user = useData("/me");
  const contact = ["/contact", "/support"].includes(path);
  const publicPage =
    contact ||
    [
      "verify",
      "sop",
      "track-application",
      "login",
      "register",
      "forgot",
      "reset",
      "confirm-email",
      "terms",
      "privacy",
      "refunds",
    ].includes(page);
  if (!publicPage && user.isError)
    return (
      <main className="wrap stack">
        <h1>Unable to connect</h1>
        <p>Check your connection and try again.</p>
        <button onClick={() => user.refetch()}>Retry</button>
      </main>
    );
  if (!publicPage && !user.data) {
    function dismiss() {
      if (path !== "/") window.history.replaceState(null, "", "/");
      setLogin(null);
    }
    function requireLogin(service: string) {
      setLogin({ service });
    }
    return (
      <>
        <div inert={user.isLoading}>
          <Header path="/" onLogin={() => setLogin({})} />
          <main>
            <QuickServices requireLogin={requireLogin} />
            <Home requireLogin={requireLogin} />
          </main>
          <footer>
            <SiteCredit />
          </footer>
        </div>
        {!user.isLoading && login && (
          <Welcome
            onDismiss={dismiss}
            onSignedIn={() =>
              login.service ? location.assign(login.service) : location.reload()
            }
          />
        )}
      </>
    );
  }

  return (
    <>
      <Header path={path} user={user.data} />
      <main>
        {user.data && <QuickServices />}
        {!page ? (
          <Home />
        ) : isRegistrationPath(path) ? (
          <RegistrationForm key={path} path={path} user={user.data} />
        ) : page === "services" ? (
          code ? (
            <Service code={code} user={user.data} />
          ) : (
            <Services />
          )
        ) : page === "how" ? (
          <How />
        ) : contact ? (
          <Contact />
        ) : path === "/updates" || path === "/support/updates" ? (
          <Updates />
        ) : page === "faq" ? (
          <FAQ />
        ) : page === "verify" ? (
          <Verify />
        ) : path === "/sop" ? (
          <SOP />
        ) : path === "/track-application" ? (
          <TrackApplication signedIn={!!user.data} loading={user.isLoading} />
        ) : page === "dashboard" ? (
          <Dashboard user={user.data} page={code || "overview"} appId={key} />
        ) : ["login", "register", "forgot", "reset", "confirm-email"].includes(
            page,
          ) ? (
          <Auth page={page} />
        ) : ["privacy", "terms", "refunds", "about"].includes(page) ? (
          <Info page={page} />
        ) : (
          <p className="wrap">
            Page unavailable. <a href="/">Go home</a>
          </p>
        )}
      </main>
      {user.data ? (
        <Footer />
      ) : (
        <footer>
          <SiteCredit />
        </footer>
      )}
      <Notice />
    </>
  );
}
export default function Page() {
  return (
    <QueryClientProvider client={client}>
      <Portal />
    </QueryClientProvider>
  );
}
