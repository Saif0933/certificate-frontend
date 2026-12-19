import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { Auth } from "./forms";
import { welcomeKey } from "./demo";
import styles from "./login.module.css";

export function Welcome() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [page, setPage] = useState<"register" | "login">("register");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const box = dialog.current!;
    if (localStorage.getItem(welcomeKey) && !box.open) return;
    box.showModal();
    localStorage.setItem(welcomeKey, "1");
    const report = (event: Event) => {
      if (box.open) setError((event as CustomEvent<string>).detail);
    };
    window.addEventListener("notice", report);
    return () => window.removeEventListener("notice", report);
  }, []);

  function switchPage(next: "register" | "login", address = "") {
    setEmail(address);
    setError("");
    setPage(next);
    dialog.current?.scrollTo(0, 0);
    dialog.current?.focus();
  }

  return (
    <dialog
      ref={dialog}
      className={styles.welcome}
      aria-label={page === "register" ? "Create account" : "Login"}
      onClick={(event) => {
        if (event.target === event.currentTarget) dialog.current?.close();
      }}
    >
      <div className={styles.card}>
        <button
          type="button"
          className={styles.close}
          aria-label="Close"
          onClick={() => dialog.current?.close()}
        >
          <X size={20} />
        </button>
        <div className={styles.art}>
          <p>
            Your certificates,
            <br />
            all in one place.
          </p>
          <span>
            Explore sample PDFs, try a payment and track your application.
          </span>
        </div>
        <div className={styles.pane}>
          {page === "register" ? (
            <div className={styles.content}>
              <div className={styles.eyebrow}>CertifyOne demo</div>
              <h1>Create account</h1>
              <p>
                Use fictional details and a test password. Your account stays in
                this browser.
              </p>
              <div className={styles.registration}>
                <Auth
                  key="register"
                  page="register"
                  onRegistered={(address) => switchPage("login", address)}
                />
              </div>
              <p className={styles.signup}>
                Already registered?{" "}
                <button
                  type="button"
                  className={styles.link}
                  onClick={() => switchPage("login")}
                >
                  Login
                </button>
              </p>
            </div>
          ) : (
            <Auth
              key="login"
              page="login"
              registeredEmail={email}
              onRegister={() => switchPage("register")}
            />
          )}
          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
        </div>
      </div>
    </dialog>
  );
}
