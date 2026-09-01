import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GrowthAspire AI Sales Workforce",
  description: "Account Intelligence + Opportunity Qualification agents",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
