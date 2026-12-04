import "./globals.css";
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import Link from "next/link";
import messages from "@/messages/en.json";
import { defaultLocale } from "@/lib/i18n/config";

// Used for URLs that match no route. It renders outside the [locale] root
// layout, so it reads the default locale's messages directly.
const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });

export const metadata: Metadata = {
  title: `${messages.notFound.title} · ${messages.app.name}`,
  description: messages.notFound.description,
};

export default function GlobalNotFound() {
  return (
    <html lang={defaultLocale} className={`${inter.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col items-center justify-center gap-3 p-6 text-center">
        <h1 className="text-2xl font-bold tracking-tight">
          {messages.notFound.title}
        </h1>
        <p className="text-muted-foreground">{messages.notFound.description}</p>
        <Link href="/dashboard" className="text-primary underline underline-offset-4">
          {messages.notFound.home}
        </Link>
      </body>
    </html>
  );
}
