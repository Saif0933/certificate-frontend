import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { demo } from "./demo";
import { Auth } from "./forms";
import styles from "./login.module.css";

export function Welcome({
  onDismiss,
  onSignedIn,
}: {
  onDismiss: () => void;
  onSignedIn: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [page, setPage] = useState<"register" | "login">("login");
  const [otp, setOtp] = useState<string>();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const box = dialog.current!;
    box.showModal();
    const report = (event: Event) => {
      if (box.open) setError((event as CustomEvent<string>).detail);
    };
    window.addEventListener("notice", report);
    return () => window.removeEventListener("notice", report);
  }, []);

  function switchPage(next: "register" | "login", address = "", code?: string) {
    setOtp(code);
    setEmail(address);
    setError("");
    setPage(next);
    dialog.current?.scrollTo(0, 0);
    dialog.current?.focus();
  }

  return (
    <dialog
      ref={dialog}
      onClose={onDismiss}
      className={styles.welcome}
      aria-label={page === "register" ? "Create account" : "Login"}
    >
      <div className={styles.card}>
        <button
          type="button"
          className={styles.close}
          aria-label="Close"
          onClick={() => dialog.current?.close()}
        >
          <X size={21} aria-hidden />
        </button>
        <div className={styles.art}>
          <p>
            Welcome to
            <br />
            Udyamseva
          </p>
          <span>
            Sign in to fill out your forms, review your details and track
            payments.
          </span>
        </div>
        <div className={styles.pane}>
          {page === "register" ? (
            <div className={styles.content}>
              <div className={styles.eyebrow}>Udyamseva</div>
              <h1>Create account</h1>
              <p>
                {demo
                  ? "Use a test password. Your account stays in this browser."
                  : "Register your email address, then sign in to continue."}
              </p>
              <div className={styles.registration}>
                <Auth
                  key="register"
                  page="register"
                  onRegistered={(address, code) =>
                    switchPage("login", address, code)
                  }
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
              localOtp={otp}
              onSignedIn={onSignedIn}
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
