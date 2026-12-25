import { useEffect, useState } from "react";
import { X } from "lucide-react";

export function OtpToast({ code }: { code: string }) {
  const [open, setOpen] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setOpen(false), 20000);
    return () => clearTimeout(timer);
  }, []);
  if (!open) return null;
  return (
    <div className="notice otp-toast" role="status" aria-live="polite">
      <div>
        <span>Email verification OTP</span>
        <strong>{code}</strong>
        <small>Local test only · Valid for 5 minutes</small>
      </div>
      <button
        type="button"
        aria-label="Dismiss OTP"
        onClick={() => setOpen(false)}
      >
        <X size={18} />
      </button>
    </div>
  );
}
