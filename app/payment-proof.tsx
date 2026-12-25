import { useEffect, useState } from "react";
import { Clock3, ImageUp, CheckCircle2, RefreshCw } from "lucide-react";
import { demo } from "./demo";
import { date, money, post, run } from "./client";
import styles from "./payment-proof.module.css";

export function PaymentProof({
  application,
  payment,
  refresh,
}: {
  application: any;
  payment: any;
  refresh: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const proof = payment.proof;
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  async function choose(selected?: File) {
    setError("");
    setFile(null);
    setPreview("");
    if (!selected) return;
    if (
      !["image/jpeg", "image/png"].includes(selected.type) ||
      selected.size > 5 * 1024 * 1024
    ) {
      setError("Choose a PNG or JPEG image up to 5 MB.");
      return;
    }
    setBusy(true);
    try {
      const bitmap = await createImageBitmap(selected);
      const pixels = bitmap.width * bitmap.height;
      bitmap.close();
      if (pixels > 16000000) throw Error();
      setFile(selected);
    } catch {
      setError("Choose a valid image up to 16 megapixels.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className={styles.box}>
      <div className={styles.top}>
        <span>
          <Clock3 size={16} /> Pending
        </span>
        <strong>{money(payment.amount)}</strong>
      </div>
      <h1>
        {proof ? "Pending admin verification" : "Upload payment screenshot"}
      </h1>
      <p>
        {application.snapshot.name}
        <br />
        Tracking number · {application.number}
        <br />
        {payment.bankReference
          ? "Bank reference"
          : "Transaction reference"} ·{" "}
        {payment.bankReference ?? (demo ? payment.id : payment.provider)}
      </p>
      {payment.proofRejection && (
        <p role="alert">
          <strong>New screenshot required</strong> · {payment.proofRejection}
        </p>
      )}
      <div className={styles.info}>
        <CheckCircle2 size={21} />
        <div>
          {proof ? (
            <>
              <b>Screenshot submitted</b>
              <p>
                {date(proof.submittedAt)} · Your payment stays pending until an
                admin verifies it.
              </p>
            </>
          ) : (
            <>
              <b>
                {application.paymentOrder.gateway === "DEMO"
                  ? "Demo checkout complete"
                  : "Payment received"}
              </b>
              <p>
                Upload a screenshot showing the amount and transaction
                reference. You do not need to pay again.
              </p>
            </>
          )}
        </div>
      </div>
      {!demo && application.paymentOrder.gateway === "DEMO" ? (
        <p className={styles.note}>
          Demo only. No money was charged. Upload a fictional screenshot without
          personal or banking details. Your test image will be saved for admin
          review.
        </p>
      ) : demo ? (
        <p className={styles.note}>
          Demo only. Use a test image with no personal or banking information.
          It will be visible in the admin preview in this browser.
        </p>
      ) : (
        <p className={styles.note}>
          Show only the payment amount and reference. Hide account balances,
          full card numbers, PINs and OTPs.
        </p>
      )}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!file || busy) return;
          setBusy(true);
          await run(async () => {
            if (demo)
              await (
                await import("./demo-reviews")
              ).submitDemoProof(application, file, proof?.id ?? "");
            else {
              const body = new FormData();
              body.set("file", file);
              if (proof) body.set("previousId", proof.id);
              await post("/payments/" + payment.id + "/proof", body);
            }
            setFile(null);
            setPreview("");
          }, "Screenshot submitted for review");
          setBusy(false);
        }}
      >
        <label className={styles.upload}>
          <ImageUp size={24} />
          {file?.name ?? (proof ? "Replace screenshot" : "Choose screenshot")}
          <small>PNG or JPEG · Up to 5 MB</small>
          <input
            type="file"
            aria-label="Payment screenshot"
            disabled={busy}
            accept="image/png,image/jpeg"
            onChange={(e) => {
              choose(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
        {preview && (
          <img
            className={styles.image}
            alt="Screenshot preview"
            src={preview}
          />
        )}
        {error && <p role="alert">{error}</p>}
        {(!proof || file) && (
          <button disabled={!file || busy}>
            {busy
              ? "Please wait…"
              : proof
                ? "Submit replacement"
                : "Submit screenshot"}
          </button>
        )}
      </form>
      <div className={styles.links}>
        <a href="/dashboard/payments">View payments</a>
        <button type="button" className="outlineBtn" onClick={refresh}>
          <RefreshCw size={15} />
          Check status
        </button>
      </div>
    </section>
  );
}
