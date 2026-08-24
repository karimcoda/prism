import type { Metadata } from "next";
import { TickerTape } from "@/components/TickerTape";
import { getCompanies } from "@/lib/api";
import "./globals.css";

export const metadata: Metadata = {
  title: "EGX AI Copilot",
  description: "تحليل استثماري بالذكاء الاصطناعي للبورصة المصرية",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const companies = await getCompanies().catch(() => []);

  return (
    <html lang="ar" dir="rtl">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-bg-void font-sans text-ink antialiased">
        <div
          className="mx-auto min-h-screen max-w-[430px]"
          style={{
            background:
              "radial-gradient(ellipse 600px 400px at 50% -10%, rgba(201,161,101,0.07), transparent)",
          }}
        >
          <TickerTape items={companies} />
          {children}
        </div>
      </body>
    </html>
  );
}
