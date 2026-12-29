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
import { demo, demoLogin } from "./demo";
import styles from "./login.module.css";

type Credentials = {
  email: string;
  password: string;
  otp?: string;
};

export function Login({
  admin = false,
  submit,
  staffChallenge,
  registeredEmail,
  onRegister,
}: {
  admin?: boolean;
  submit: (data: Credentials) => Promise<void>;
  staffChallenge: boolean;
  registeredEmail?: string;
  onRegister?: () => void;
}) {
  const [visible, setVisible] = useState(false);
  const {
    register,
    handleSubmit,
    setValue,
    formState: { isReady, isSubmitting },
  } = useForm<Credentials>({ defaultValues: { email: registeredEmail || "" } });
  const content = (
    <div className={styles.content}>
      <h1>
        {admin ? "Admin login" : registeredEmail ? "Account created" : "Login"}
      </h1>
      <p>
        {admin
          ? staffChallenge
            ? "Enter the code from your authenticator app to continue."
            : "Sign in to the Udyamseva admin dashboard."
          : registeredEmail
            ? "Enter the password you chose when you registered."
            : demo
              ? "Use your registered email or try the demo account."
              : "Sign in with the email and password you used to register."}
      </p>
      {demo && !registeredEmail && !staffChallenge && (
        <div className={styles.demoAccount}>
          <div>
            <span>{demoLogin.email}</span>
            <span>{demoLogin.password}</span>
          </div>
          <button
            type="button"
            disabled={!isReady || isSubmitting}
            onClick={() => {
              setValue("email", demoLogin.email);
              setValue("password", demoLogin.password);
            }}
          >
            Fill demo details
          </button>
        </div>
      )}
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
            {!demo && <a href="/forgot">Forgot password?</a>}
          </div>
          <div className={styles.field}>
            <LockKeyhole size={19} aria-hidden />
            <input
              id="login-password"
              type={visible ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Enter your password"
              minLength={admin ? 9 : 12}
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
      {admin ? (
        <p className={styles.signup}>
          <a href="/">Back to website</a>
        </p>
      ) : (
        <p className={styles.signup}>
          New to Udyamseva?{" "}
          {onRegister ? (
            <button type="button" className={styles.link} onClick={onRegister}>
              Create account
            </button>
          ) : (
            <a href="/register">Create account</a>
          )}
        </p>
      )}
      <div className={styles.legal}>
        <a href="/terms">Terms</a> · <a href="/privacy">Privacy</a>
      </div>
    </div>
  );
  if (onRegister) return content;
  return (
    <section
      className={styles.screen}
      style={admin ? { minHeight: "100dvh" } : undefined}
    >
      <div className={styles.card}>
        <div className={styles.art}>
          {admin ? (
            <>
              <p>Udyamseva</p>
              <span>
                Review applications, manage accounts and track payments.
              </span>
            </>
          ) : (
            <>
              <p>
                Your certificates,
                <br />
                all in one place.
              </p>
              <span>
                Track applications, download certificates and verify documents
                with Udyamseva.
              </span>
            </>
          )}
        </div>
        {content}
      </div>
    </section>
  );
}
