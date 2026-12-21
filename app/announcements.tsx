import { useState } from "react";
import { ArrowUpRight, ChevronDown, FileText } from "lucide-react";
import { archiveUrl, notices } from "./msme-notices";
import styles from "./announcements.module.css";

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export function Announcements() {
  const [count, setCount] = useState(6);
  const visible = notices.slice(0, count);
  return (
    <section className={styles.archive} aria-labelledby="msme-notices">
      <div className={styles.intro}>
        <h2 id="msme-notices">MSME announcements</h2>
        <a href={archiveUrl} target="_blank" rel="noopener noreferrer">
          Source: CHAMPIONS <ArrowUpRight size={16} aria-hidden />
        </a>
      </div>
      <table role="table" aria-labelledby="msme-notices">
        <thead role="rowgroup">
          <tr role="row">
            <th role="columnheader" scope="col">
              S.No.
            </th>
            <th role="columnheader" scope="col">
              Title
            </th>
            <th role="columnheader" scope="col">
              View / Download
            </th>
            <th role="columnheader" scope="col">
              Posted date
            </th>
          </tr>
        </thead>
        <tbody role="rowgroup" id="notice-rows">
          {visible.map(({ title, url, date }, index) => {
            const pdf = url.toLowerCase().endsWith(".pdf");
            const Icon = pdf ? FileText : ArrowUpRight;
            const action = pdf ? "View PDF" : "View notice";
            return (
              <tr key={url} role="row">
                <td role="cell">
                  <span>{index + 1}</span>
                </td>
                <td role="cell">{title}</td>
                <td role="cell">
                  <a
                    href={url}
                    rel="noopener noreferrer"
                    target="_blank"
                    aria-label={action + " – " + title}
                  >
                    {action} <Icon size={17} aria-hidden />
                  </a>
                </td>
                <td role="cell">
                  <time dateTime={date}>
                    {dateFormat.format(new Date(date))}
                  </time>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className={styles.more}>
        <span role="status">
          Showing {visible.length} of {notices.length}
        </span>
        {visible.length < notices.length && (
          <button
            type="button"
            className="outlineBtn"
            aria-controls="notice-rows"
            onClick={() => setCount(count + 8)}
          >
            Show more <ChevronDown size={17} aria-hidden />
          </button>
        )}
      </div>
    </section>
  );
}
