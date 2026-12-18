import type { Metadata, Viewport } from "next";
import { Instrument_Sans, Inter, JetBrains_Mono } from "next/font/google";
import "../globals.css";
import { cn } from "@/lib/utils";
import { intlLocales, locales } from "@/lib/i18n/config";
import { getLocale, getMessages } from "@/lib/i18n/dictionaries";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/toast";
import { CloseLabelProvider } from "@/components/ui/close-label";
import { DayLocaleProvider } from "@/components/day-text";
import { QueryProvider } from "@/components/query-provider";
import { ThemeProvider } from "next-themes";
import { themeScript } from "@/lib/theme";
import { SpeedInsights } from "@vercel/speed-insights/next";

const instrumentSansHeading = Instrument_Sans({
  subsets: ["latin"],
  variable: "--font-heading",
});

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
// mono shows only in chart labels and machine strings (ids, emails, logs; DESIGN.md §4): not worth a preload on every page (docs/17-PERFORMANCE.md #7)
const jetBrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  preload: false,
});

// Cache Components needs at least one value for each root parameter.
export async function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata(): Promise<Metadata> {
  const { app } = await getMessages();
  return {
    title: { default: app.name, template: `%s · ${app.name}` },
    description: app.description,
    // F11: PNG icons made by `pnpm make-icons`; the manifest is app/manifest.ts
    icons: {
      icon: [{ url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" }],
      apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
    },
    appleWebApp: { capable: true, title: app.name, statusBarStyle: "default" },
  };
}

// `viewport-fit=cover` lets the tab bar reach the home indicator (env(safe-area-inset-bottom)).
export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8fbfb" },
    { media: "(prefers-color-scheme: dark)", color: "#111b1d" },
  ],
};

// Root layout: providers only. The authenticated shell is (app)/layout.tsx.
export default async function RootLayout({
  children,
}: LayoutProps<"/[locale]">) {
  const { common } = await getMessages();
  const locale = await getLocale();
  return (
    <html
      lang={locale}
      className={cn(
        "h-full",
        "antialiased",
        instrumentSansHeading.variable,
        inter.variable,
        jetBrainsMono.variable,
      )}
      suppressHydrationWarning
    >
      <head>
        {/* the saved theme before the first paint (lib/theme.ts), so it never flashes the default */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        {/* Chrome offers the install prompt once, often before React runs: keep it for the install
            guide (features/settings/install-guide.tsx), which reads window.__primeInstall. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__primeInstall=e;dispatchEvent(new Event('prime-install'))});addEventListener('appinstalled',function(){window.__primeInstall=null;dispatchEvent(new Event('prime-install'))});",
          }}
        />
      </head>
      <body className="min-h-full flex flex-col font-sans">
        <CloseLabelProvider label={common.close}>
          <DayLocaleProvider locale={intlLocales[locale]}>
            <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
              <QueryProvider>
                <TooltipProvider>{children}</TooltipProvider>
              </QueryProvider>
            </ThemeProvider>
          </DayLocaleProvider>
          <Toaster />
        </CloseLabelProvider>
        {/* real-user LCP, INP and CLS at p75 from the family's phones (docs/17-PERFORMANCE.md #5) */}
        <SpeedInsights />
      </body>
    </html>
  );
}
