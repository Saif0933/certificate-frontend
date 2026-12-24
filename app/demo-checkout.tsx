import { CreditCard, Smartphone } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { money, post, run } from "./client";
import { demoMethods } from "./demo";

type Method = (typeof demoMethods)[number];
type CardMethod = Exclude<Method, "UPI">;
const testCards: Record<CardMethod, string> = {
  "Debit Card": "4000 0566 5566 5556",
  "Credit Card": "4242 4242 4242 4242",
};

function TestCard({ method }: { method: CardMethod }) {
  const number = testCards[method];
  return (
    <fieldset className="stack">
      <legend className="mb-2 font-semibold">{method} details</legend>
      <div className="rounded-lg bg-violet-50 p-3 text-sm text-violet-950">
        <p>Use only these test details. Never enter a real card.</p>
        <strong className="tabular-nums">{number}</strong>
        <p>Expiry 12/35 · CVV 123 · Use a fictional name.</p>
      </div>
      <label>
        Cardholder name
        <input
          autoComplete="off"
          placeholder="Demo User"
          required
          maxLength={60}
          pattern=".*[a-zA-Z].*"
        />
      </label>
      <label>
        Card number
        <input
          autoComplete="off"
          inputMode="numeric"
          placeholder="0000 0000 0000 0000"
          required
          maxLength={19}
          pattern={number.replaceAll(" ", " ?")}
          title="Enter the test number shown above"
        />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label>
          Expiry (MM/YY)
          <input
            autoComplete="off"
            inputMode="numeric"
            placeholder="MM/YY"
            required
            maxLength={5}
            pattern="12/35"
            title="Use test expiry 12/35"
            onChange={(event) => {
              const digits = event.target.value.replace(/\D/g, "").slice(0, 4);
              event.target.value =
                digits.length > 2
                  ? digits.slice(0, 2) + "/" + digits.slice(2)
                  : digits;
            }}
          />
        </label>
        <label>
          CVV
          <input
            type="password"
            autoComplete="off"
            inputMode="numeric"
            placeholder="•••"
            required
            maxLength={3}
            pattern="123"
            title="Use test CVV 123"
          />
        </label>
      </div>
    </fieldset>
  );
}

function UpiCode({ reference, amount }: { reference: string; amount: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [code] = useState(() =>
    String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000)),
  );
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const message = [
      "Udyamseva UPI demo",
      reference,
      "INR " + (amount / 100).toFixed(2),
      "Demo code " + code,
      "No money will be charged.",
    ].join("\n");
    QRCode.toCanvas(canvas.current!, message, { scale: 6, margin: 4 }).catch(
      () => setFailed(true),
    );
  }, [amount, code, reference]);
  return (
    <div className="grid justify-items-center gap-3 text-center">
      <strong>Scan to confirm demo payment</strong>
      {failed ? (
        <p role="alert">QR unavailable. Use the demo code below.</p>
      ) : (
        <canvas
          ref={canvas}
          role="img"
          aria-label="UPI demo QR code"
          className="max-w-full"
        />
      )}
      <p className="max-w-sm text-sm text-slate-600">
        Scan with your phone camera and enter the six-digit code shown in the QR
        text. This demo does not open a banking app.
      </p>
      <label>
        Demo code
        <input
          required
          inputMode="numeric"
          autoComplete="off"
          maxLength={6}
          pattern={code}
          title="Enter the six digits from this QR code"
          placeholder="000000"
          className="block text-center tracking-widest"
        />
      </label>
      <details className="w-full text-sm">
        <summary>On the same device? Show demo code</summary>
        <p className="mt-2 text-lg tracking-widest">{code}</p>
      </details>
    </div>
  );
}

type CheckoutProps = {
  base: string;
  application: {
    number: string;
    snapshot: { name: string; fee: number; tax: number };
  };
};

export function DemoCheckout({ application, base }: CheckoutProps) {
  const [method, select] = useState<Method>();
  const [busy, setBusy] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const { name, fee, tax } = application.snapshot;
  const total = money(fee + tax);
  useEffect(() => {
    heading.current?.focus();
    heading.current?.scrollIntoView({ block: "start" });
  }, []);

  return (
    <section className="stack w-full max-w-2xl">
      <h1 ref={heading} tabIndex={-1} className="scroll-mt-6 outline-none">
        Payment
      </h1>
      <form
        method="post"
        autoComplete="off"
        className="panel stack"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!method || busy) return;
          setBusy(true);
          await run(async () => {
            await post(base + "/pay", { method });
            window.scrollTo(0, 0);
          }, "");
          setBusy(false);
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-violet-50 p-4">
          <div>
            <p className="text-sm text-slate-600">
              Tracking number · {application.number}
            </p>
            <strong>{name}</strong>
          </div>
          <div>
            <p className="text-sm text-slate-600">Test amount</p>
            <strong className="text-2xl">{total}</strong>
          </div>
        </div>
        <fieldset disabled={busy}>
          <legend className="mb-3 font-semibold">
            Choose a payment method
          </legend>
          <div className="grid gap-3">
            {demoMethods.map((option) => {
              const Icon = option === "UPI" ? Smartphone : CreditCard;
              return (
                <label
                  key={option}
                  className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 p-4 hover:border-violet-400 has-checked:border-violet-600 has-checked:bg-violet-50"
                >
                  <Icon size={22} className="text-violet-700" aria-hidden />
                  <span className="flex-1">
                    {option}
                    <small className="block font-normal text-slate-600">
                      {option === "UPI"
                        ? "Scan QR code"
                        : "Enter test card details"}
                    </small>
                  </span>
                  <input
                    type="radio"
                    name="method"
                    value={option}
                    required
                    checked={method === option}
                    onChange={() => select(option)}
                  />
                </label>
              );
            })}
          </div>
        </fieldset>
        {method === "UPI" ? (
          <UpiCode reference={application.number} amount={fee + tax} />
        ) : method ? (
          <TestCard key={method} method={method} />
        ) : null}
        <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-950">
          Test payment only. No money will be charged.
        </p>
        <button type="submit" disabled={!method || busy}>
          {busy
            ? "Processing…"
            : method
              ? "Pay " + total + " via " + method
              : "Pay " + total}
        </button>
        <a className="text-center" href="/dashboard/applications">
          Pay later
        </a>
      </form>
    </section>
  );
}
