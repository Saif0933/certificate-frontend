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
  Notice,
} from "../home";
import { Auth, Info, Service, Verify } from "../forms";
import { isRegistrationPath } from "../registration-options";
import { RegistrationForm } from "../registration-form";
import { Updates } from "../support";
import { Contact } from "../contact";
import { SOP } from "../sop";
import { TrackApplication } from "../track-application";
import { Welcome } from "../welcome";
import Dashboard from "../dashboard";
function Portal() {
  const [login, setLogin] = useState<{ service?: string } | null>({});
  const path = usePathname(),
    [, page, code, key] = path.split("/"),
    user = useData("/me");
  const contact = ["/contact", "/support", "/dashboard/support"].includes(path);
  const publicPage =
    contact ||
    [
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
      {user.data && <Footer />}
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
