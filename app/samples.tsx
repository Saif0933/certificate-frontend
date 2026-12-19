import { Download, ShieldCheck } from "lucide-react";
import { services } from "./demo";

export function Sample({
  code,
  verify = true,
}: {
  code: string;
  verify?: boolean;
}) {
  const service = services.find((item) => item.code === code);
  if (!service) return null;
  const path = "/samples/" + service.code;
  return (
    <div className="grid gap-3 max-w-md">
      <a
        href={path + ".pdf"}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={"View sample " + service.name}
      >
        <img
          src={path + ".png"}
          width="840"
          height="590"
          className="w-full rounded-lg border border-slate-200 shadow-sm transition-shadow hover:shadow-md"
          alt={"Sample " + service.name + " for Aanya Sharma"}
        />
      </a>
      <div className="actions text-sm">
        <a className="btn" href={path + ".pdf"} download>
          <Download size={16} /> Download PDF
        </a>
        {verify && (
          <a
            href={"/verify?code=" + service.sampleNumber}
            className="inline-flex gap-1 items-center text-blue-700 font-semibold"
          >
            <ShieldCheck size={16} /> {service.sampleNumber}
          </a>
        )}
      </div>
    </div>
  );
}

export function SampleGallery() {
  return (
    <section className="stack">
      <h3>Sample certificates</h3>
      <p>
        Open a preview, download a sample PDF or select its ID to check it in
        the demo.
      </p>
      <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
        {services.map((s) => (
          <Sample key={s.code} code={s.code} />
        ))}
      </div>
    </section>
  );
}
