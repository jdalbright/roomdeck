import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "RoomDeck",
  description: "Real-time rooms and party games.",
  applicationName: "RoomDeck",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
