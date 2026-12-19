"use client";
import { usePathname } from "next/navigation";
import { QueryClientProvider } from "@tanstack/react-query";
import { client, useData } from "../client";
import { demo } from "../demo";
import { Header, Home, Services, FAQ, How, Footer, Notice } from "../home";
import { Auth, Info, Service, Verify } from "../forms";
import Dashboard from "../dashboard";
import { Welcome } from "../welcome";
function Portal() {
  const path = usePathname(),
    [, page, code, key] = path.split("/"),
    user = useData("/me");
  return (
    <>
      <Header path={path} user={user.data} />
      {demo && (
        <p className="bg-amber-50 text-center text-sm py-2">
          Demo only. Use fictional details. Data stays in this browser.
        </p>
      )}
      <main>
        {!page ? (
          <>
            <Home />
            {demo && user.isSuccess && !user.data && <Welcome />}
          </>
        ) : page === "services" ? (
          code ? (
            <Service code={code} user={user.data} />
          ) : (
            <Services />
          )
        ) : page === "how" ? (
          <How />
        ) : page === "faq" ? (
          <FAQ />
        ) : page === "verify" ? (
          <Verify />
        ) : page === "dashboard" ? (
          user.isLoading ? (
            <p className="wrap">Loading…</p>
          ) : user.data ? (
            <Dashboard user={user.data} page={code || "overview"} appId={key} />
          ) : (
            <Auth page="login" />
          )
        ) : ["login", "register", "forgot", "reset", "confirm-email"].includes(
            page,
          ) ? (
          <Auth page={page} />
        ) : [
            "privacy",
            "terms",
            "refunds",
            "about",
            "support",
            "contact",
          ].includes(page) ? (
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
