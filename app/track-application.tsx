import { useState } from "react";
import { ArrowRight, FileSearch, Search } from "lucide-react";
import { date, label, post } from "./client";
import { Welcome } from "./welcome";

type TrackedApplication = {
  id: string;
  number: string;
  name: string;
  status: string;
  submitted?: string | null;
  proofSubmitted: boolean | null;
};

function statusText(application: TrackedApplication) {
  if (
    application.status === "PAYMENT_PENDING" &&
    application.proofSubmitted !== null
  )
    return application.proofSubmitted
      ? "Pending admin verification"
      : "Payment screenshot required";
  return label(application.status);
}

export function TrackApplication({
  signedIn,
  loading,
}: {
  signedIn: boolean;
  loading: boolean;
}) {
  const [number, setNumber] = useState("");
  const [login, setLogin] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<TrackedApplication | null>(null);
  const [error, setError] = useState("");

  async function checkStatus() {
    setLogin(false);
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const { application } = await post("/applications/track", { number });
      if (application) setResult(application);
      else
        setError(
          "No application found in this account. Check the tracking number and try again.",
        );
    } catch {
      setError("We couldn't check your application. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="wrap narrow stack">
      <div className="panel stack">
        <FileSearch
          className="rounded-xl bg-violet-50 p-3 text-violet-700"
          size={54}
          aria-hidden
        />
        <h1>Track Application</h1>
        <p className="text-slate-600">
          Use the application number shown on your payment screen.{" "}
          {signedIn ? (
            <>
              You can also find it in{" "}
              <a href="/dashboard/applications">My applications</a>.
            </>
          ) : (
            "To see your status, sign in with the account you used to apply."
          )}
        </p>
        <form
          className="grid gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (!number.trim()) return setError("Enter your tracking number.");
            if (!signedIn) return setLogin(true);
            void checkStatus();
          }}
        >
          <label htmlFor="tracking-number">Tracking number</label>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              id="tracking-number"
              placeholder="Enter your tracking number"
              autoComplete="off"
              spellCheck={false}
              required
              maxLength={64}
              disabled={loading}
              readOnly={busy}
              value={number}
              onChange={(event) => {
                setNumber(event.target.value);
                setResult(null);
                setError("");
              }}
            />
            <button
              className="shrink-0"
              type="submit"
              disabled={loading || busy}
            >
              <Search size={18} aria-hidden />
              {busy ? "Checking…" : "Check Status"}
            </button>
          </div>
        </form>
        {error && (
          <p role="alert" className="text-red-700">
            {error}
          </p>
        )}
        {result && (
          <div className="grid gap-2 rounded-xl bg-violet-50 p-4">
            <p role="status">
              Application status · <strong>{statusText(result)}</strong>
            </p>
            <p>
              {result.name} · {result.number}
            </p>
            {result.submitted && <p>Submitted on {date(result.submitted)}</p>}
            <a
              className="flex items-center gap-2 justify-self-start font-semibold"
              href={"/dashboard/applications/" + result.id}
            >
              View details <ArrowRight size={17} aria-hidden />
            </a>
          </div>
        )}
      </div>
      {login && (
        <Welcome onDismiss={() => setLogin(false)} onSignedIn={checkStatus} />
      )}
    </section>
  );
}
