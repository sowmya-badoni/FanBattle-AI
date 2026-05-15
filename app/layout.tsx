import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FanBattle AI",
  description: "Realtime gamified sports fan engagement powered by Firebase and Gemini."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="dark">
      <body>{children}</body>
    </html>
  );
}
