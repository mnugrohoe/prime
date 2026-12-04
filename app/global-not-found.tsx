import "./globals.css";
import type { Metadata } from "next";
import { Instrument_Sans, Inter } from "next/font/google";
import Link from "next/link";
import messages from "@/messages/en.json";
import { defaultLocale } from "@/lib/i18n/config";

// Used for URLs that match no route. It renders outside the [locale] root
// layout, so it reads the default locale's messages directly.
const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const heading = Instrument_Sans({ variable: "--font-heading", subsets: ["latin"] });

export const metadata: Metadata = {
  title: `${messages.notFound.title} · ${messages.app.name}`,
  description: messages.notFound.description,
};

export default function GlobalNotFound() {
  return (
    <html lang={defaultLocale} className={`${inter.variable} ${heading.variable} h-full antialiased`}>
      <body className="min-h-full font-sans">
        <main className="flex min-h-svh flex-col items-center justify-center gap-3 p-6 text-center">
          <h1 className="font-heading text-xl font-semibold">{messages.notFound.title}</h1>
          <p className="text-sm text-muted-foreground">{messages.notFound.description}</p>
          <Link href="/dashboard" className="text-sm text-primary underline underline-offset-4">
            {messages.notFound.home}
          </Link>
        </main>
      </body>
    </html>
  );
}
