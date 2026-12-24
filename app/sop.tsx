import { ArrowRight, BookOpen } from "lucide-react";
import { demo } from "./demo";

export function SOP() {
  return (
    <section className="wrap narrow stack">
      <div className="panel stack">
        <p className="flex items-center gap-2 font-semibold text-violet-700">
          <BookOpen size={20} aria-hidden />
          Udyamseva
        </p>
        <h1>Standard Operating Procedure</h1>
        {demo && (
          <p className="rounded-lg bg-amber-50 p-3 text-amber-950">
            This demo uses test payments. Use fictional details. Completing the
            demo does not submit a government registration.
          </p>
        )}
        <ol className="grid gap-5 leading-relaxed">
          {[
            "Once the application has been submitted with all the required information and documents, we will initiate the processing. Our representative may contact the client via phone call, SMS, email, or WhatsApp to obtain OTPs, request additional information, or collect any further documents required for processing.",
            "Upon receiving all the required documents and information from the client, we will initiate the order processing and strive to complete it within a reasonable timeframe.",
            "Once the processing is completed, the final certificate or relevant documents will be delivered to the client's registered email address at the earliest possible opportunity.",
          ].map((step, index) => (
            <li key={step} className="flex gap-3">
              <span
                aria-hidden
                className="grid size-8 shrink-0 place-items-center rounded-full bg-violet-100 font-bold text-violet-800"
              >
                {index + 1}
              </span>
              <p>{step}</p>
            </li>
          ))}
        </ol>
        <div
          role="note"
          className="rounded-lg border-l-4 border-violet-600 bg-violet-50 p-4 leading-relaxed"
        >
          <strong className="mb-2 block text-violet-800">NOTE</strong>
          <p>
            Service delivery may be delayed or restricted if the client fails to
            provide the required OTPs, additional details, or documents. All
            submitted information and documents will be stored temporarily and
            automatically deleted from our servers after completion of the
            service process.
          </p>
        </div>
        <div className="actions">
          <a className="btn" href="/new-registration">
            New Registration <ArrowRight size={17} aria-hidden />
          </a>
          <a className="btn outlineBtn" href="/track-application">
            Track Application
          </a>
        </div>
      </div>
    </section>
  );
}
