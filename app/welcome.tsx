import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { Auth } from "./forms";
import styles from "./login.module.css";

export function Welcome({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [page, setPage] = useState<"register" | "login">("login");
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
      onClose={onClose}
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
            Your CertifyOne
            <br />
            account
          </p>
          <span>
            Udyam services open on government websites. You can use them without
            a CertifyOne account.
          </span>
        </div>
        <div className={styles.pane}>
          {page === "register" ? (
            <div className={styles.content}>
              <div className={styles.eyebrow}>CertifyOne demo</div>
              <h1>Create account</h1>
              <p>
                This test account stays in your browser. Use a unique test
                password.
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
