import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, ExternalLink } from "lucide-react";
import type { Order } from "../../shared/admin";
import { api, client, date, post } from "../client";
import { demo } from "../demo";
import s from "./admin.module.css";

export function ProofReview({
  attempt,
}: {
  attempt: Order["payments"][number];
}) {
  const proof = attempt.proof!;
  const [url, setUrl] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState("");
  const image = useQuery<Blob>({
    queryKey: ["payment-proof", proof.id],
    gcTime: 0,
    staleTime: Infinity,
    queryFn: async () =>
      demo
        ? (await import("../demo-reviews")).demoImage(attempt.id, proof.id)
        : (
            await api.get("/admin/payment-proofs/" + proof.id, {
              responseType: "blob",
            })
          ).data,
  });
  useEffect(() => {
    if (!image.data) return;
    const src = URL.createObjectURL(image.data);
    setLoaded(false);
    setUrl(src);
    return () => URL.revokeObjectURL(src);
  }, [image.data]);
  async function verify() {
    if (!loaded || busy || verified || proof.verifiedAt) return;
    setBusy(true);
    setError("");
    try {
      if (demo)
        await (
          await import("../demo-reviews")
        ).verifyDemoProof(attempt.id, proof.id);
      else await post("/admin/payment-proofs/" + proof.id + "/verify");
      setVerified(true);
      await client.invalidateQueries({ queryKey: ["admin"] });
    } catch {
      setError(
        "Unable to verify. Close this panel and refresh to check the latest screenshot.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className={s.proof}>
      <strong>Payment screenshot</strong>
      <small>Submitted {date(String(proof.submittedAt))}</small>
      {image.isPending && <p role="status">Loading screenshot…</p>}
      {image.isError && (
        <button onClick={() => image.refetch()}>Retry screenshot</button>
      )}
      {url && (
        <>
          <img
            src={url}
            alt="Payment screenshot"
            onLoad={() => setLoaded(true)}
            onError={() => {
              setLoaded(false);
              setError("Cannot display the screenshot.");
            }}
          />
          <a href={url} target="_blank" rel="noreferrer">
            Open full size <ExternalLink size={14} />
          </a>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {verified || proof.verifiedAt ? (
        <p role="status">
          Payment verified
          {proof.verifiedBy ? " by " + proof.verifiedBy.name : ""}
          {proof.verifiedAt ? " · " + date(String(proof.verifiedAt)) : ""}
        </p>
      ) : (
        attempt.status === "PENDING" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              verify();
            }}
          >
            <label>
              <input type="checkbox" required disabled={!loaded || busy} />I
              checked the amount and transaction reference.
            </label>
            <button type="submit" disabled={!loaded || busy}>
              <CheckCircle2 size={17} />
              {busy ? "Verifying…" : "Verify payment"}
            </button>
          </form>
        )
      )}
    </div>
  );
}
