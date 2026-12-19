import "@fontsource-variable/inter";
import "./globals.css";
export const metadata = {
  title: "CertifyOne — Certificate Services",
  description: "Apply, track and verify certificates online.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
