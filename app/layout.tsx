import "@fontsource-variable/inter";
import "./globals.css";
export const metadata = {
  title: "CertifyOne — Udyam Registration Certificate",
  description:
    "Find the official forms for MSME registration, UAM migration, certificate printing and updates.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
