import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import "./signature.css";
import "./reference-match.css";
import "./command-v4.css";
import { UIPreferences } from "@/lib/ui-preferences";
import { AuthProvider } from "@/lib/auth-context";
import { Toaster } from "react-hot-toast";

const manrope = localFont({ src: "./fonts/manrope.woff2", variable: "--font-manrope", weight: "200 800", display: "swap" });

const geist = localFont({
  src: "./fonts/geist-latin.woff2",
  variable: "--font-geist",
  weight: "100 900",
  display: "swap",
});

const inter = localFont({
  src: "./fonts/inter.woff2",
  variable: "--font-inter",
  weight: "400 700",
  display: "swap",
});

const newsreader = localFont({
  src: [
    { path: "./fonts/newsreader-normal.woff2", style: "normal" },
    { path: "./fonts/newsreader-italic.woff2", style: "italic" },
  ],
  variable: "--font-newsreader",
  weight: "400 700",
  display: "swap",
  preload: false,
});

const plex = localFont({
  src: [
    { path: "./fonts/plex-400.woff2", weight: "400" },
    { path: "./fonts/plex-500.woff2", weight: "500" },
    { path: "./fonts/plex-600.woff2", weight: "600" },
  ],
  variable: "--font-plex",
  display: "swap",
});

const devanagari = localFont({
  src: "./fonts/devanagari.woff2",
  variable: "--font-devanagari",
  weight: "400",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: "PRAVAHA — Intelligence in Every Drop.",
  description:
    "Intelligent coastal plastic management and environmental decision intelligence connecting daily monitoring, rainfall-driven risk scoring, RainClock intervention planning, unexpected rainfall response, and evidence-verified recovery.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${manrope.variable} ${geist.variable} ${inter.variable} ${newsreader.variable} ${plex.variable} ${devanagari.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-atlantic-black text-ink-primary">
        <UIPreferences>
          <AuthProvider>
            {children}
            <Toaster
              position="top-right"
              toastOptions={{
                duration: 4200,
                style: {
                  background: "var(--color-elevated-surface)",
                  color: "var(--color-ink-primary)",
                  border: "1px solid color-mix(in oklab, var(--color-arctic-silver) 22%, transparent)",
                  borderRadius: "12px",
                  fontSize: "14px",
                  boxShadow: "0 12px 36px rgba(48, 76, 73, 0.12)",
                },
                success: {
                  iconTheme: {
                    primary: "var(--color-ocean-crystal)",
                    secondary: "var(--color-atlantic-black)",
                  },
                },
                error: {
                  iconTheme: {
                    primary: "var(--color-risk-critical)",
                    secondary: "var(--color-ink-primary)",
                  },
                },
              }}
            />
          </AuthProvider>
        </UIPreferences>
      </body>
    </html>
  );
}
