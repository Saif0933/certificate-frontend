"use client";
import { redirect, usePathname } from "next/navigation";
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
import dynamic from "next/dynamic";
import { Updates } from "../support";
import { Contact } from "../contact";
import { SOP } from "../sop";
import { TrackApplication } from "../track-application";
import { demo } from "../demo";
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
  const path = usePathname() ?? "/";
  const [, page, code, key] = path.split("/");
  const contact = ["/contact", "/support"].includes(path);
  const dashboard = page === "dashboard";
  const user = useData(dashboard && !demo ? "/me" : "");
  if (page === "login" || page === "register") redirect("/");
  const visitor = user.data ?? { role: "USER", guest: true };
  return (
    <>
      <Header path={path} />
      <main>
        <QuickServices />
        {!page ? (
          <Home />
        ) : isRegistrationPath(path) ? (
          <RegistrationForm key={path} path={path} />
        ) : page === "services" ? (
          code ? (
            <Service code={code} />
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
          <TrackApplication />
        ) : page === "dashboard" ? (
          user.isLoading ? (
            loading()
          ) : user.isError ? (
            <button onClick={() => user.refetch()}>Retry</button>
          ) : (
            <Dashboard user={visitor} page={code || "overview"} appId={key} />
          )
        ) : ["forgot", "reset", "confirm-email"].includes(page) ? (
          <Auth page={page} />
        ) : ["privacy", "terms", "refunds", "about"].includes(page) ? (
          <Info page={page} />
        ) : (
          <p className="wrap">
            Page unavailable. <a href="/">Go home</a>
          </p>
        )}
      </main>
      <Footer />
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
