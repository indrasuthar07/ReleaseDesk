import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "ReleaseDesk — From concept to release",
  description:
    "A focused release workspace for film and music studios. Prepare, edit and export your next release kit.",
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
