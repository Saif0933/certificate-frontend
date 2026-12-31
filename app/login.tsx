import {
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  LockKeyhole,
  Mail,
} from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { run } from "./client";
import styles from "./login.module.css";

type Credentials = {
  email: string;
  password: string;
  otp?: string;
};

export function Login({
  submit,
  staffChallenge,
}: {
  submit: (data: Credentials) => Promise<void>;
  staffChallenge: boolean;
}) {
  const [visible, setVisible] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { isReady, isSubmitting },
  } = useForm<Credentials>();
  const content = (
    <div className={styles.content}>
      <h1>Admin login</h1>
      <p>
        {staffChallenge
          ? "Enter the code from your authenticator app to continue."
          : "Sign in to the Udyamseva admin dashboard."}
      </p>
      <form
        method="post"
        onSubmit={handleSubmit((data) => run(() => submit(data), ""))}
      >
        <div>
          <label htmlFor="login-email">Email address</label>
          <div className={styles.field}>
            <Mail size={19} aria-hidden />
            <input
              id="login-email"
              type="email"
              autoComplete="username"
              placeholder="you@example.com"
              required
              {...register("email")}
            />
          </div>
        </div>
        <div>
          <div className={styles.row}>
            <label htmlFor="login-password">Password</label>
            <a href="/forgot">Forgot password?</a>
          </div>
          <div className={styles.field}>
            <LockKeyhole size={19} aria-hidden />
            <input
              id="login-password"
              type={visible ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Enter your password"
              maxLength={128}
              required
              {...register("password")}
            />
            <button
              type="button"
              aria-controls="login-password"
              aria-label={visible ? "Hide characters" : "Show characters"}
              onClick={() => setVisible(!visible)}
            >
              {visible ? <EyeOff size={19} /> : <Eye size={19} />}
            </button>
          </div>
        </div>
        {staffChallenge && (
          <div>
            <label htmlFor="login-otp">Staff authenticator code</label>
            <div className={styles.field}>
              <KeyRound size={19} aria-hidden />
              <input
                id="login-otp"
                autoComplete="one-time-code"
                required
                {...register("otp")}
              />
            </div>
          </div>
        )}
        <button className={styles.submit} disabled={!isReady || isSubmitting}>
          {isSubmitting ? "Please wait…" : "Login"}{" "}
          <ArrowRight size={19} aria-hidden />
        </button>
      </form>
      <p className={styles.signup}>
        <a href="/">Back to website</a>
      </p>
      <div className={styles.legal}>
        <a href="/terms">Terms</a> · <a href="/privacy">Privacy</a>
      </div>
    </div>
  );
  return (
    <section className={styles.screen} style={{ minHeight: "100dvh" }}>
      <div className={styles.card}>
        <div className={styles.art}>
          <p>Udyamseva</p>
          <span>Review applications, manage accounts and track payments.</span>
        </div>
        {content}
      </div>
    </section>
  );
}
