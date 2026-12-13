import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Getpack Lite — Powered by Anythink",
  description: "A focused logistics workspace. Track every shipment from dispatch to delivery.",
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
