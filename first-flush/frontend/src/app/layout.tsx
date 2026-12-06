import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { UIPreferences } from "@/lib/ui-preferences";
import { AuthProvider } from "@/lib/auth-context";
import { Toaster } from "react-hot-toast";

const manrope = localFont({
  src: "./fonts/manrope.woff2",
  variable: "--font-manrope",
  weight: "400 700",
  display: "swap",
});
const inter = localFont({
  src: "./fonts/inter.woff2",
  variable: "--font-inter",
  weight: "400 700",
  display: "swap",
});
const plex = localFont({
  src: [
    { path: "./fonts/plex-400.woff2", weight: "400" },
    { path: "./fonts/plex-500.woff2", weight: "500" },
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
    "Adaptive coastal-plastic intelligence platform connecting daily monitoring, rainfall-driven risk scoring, RainClock intervention planning, unexpected rainfall response, and evidence-verified recovery.",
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
      className={`${manrope.variable} ${plex.variable} ${inter.variable} ${devanagari.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-obsidian text-soft-ivory">
        <UIPreferences>
          <AuthProvider>
            {children}
            <Toaster
              position="top-right"
              toastOptions={{
                duration: 4200,
                style: {
                  background: "var(--color-midnight-teal)",
                  color: "var(--color-soft-ivory)",
                  border: "1px solid rgba(131, 217, 200, 0.22)",
                  borderRadius: "12px",
                  fontSize: "14px",
                  boxShadow: "0 16px 36px rgba(0,0,0,0.45)",
                },
                success: {
                  iconTheme: {
                    primary: "var(--color-sea-glass)",
                    secondary: "var(--color-obsidian)",
                  },
                },
                error: {
                  iconTheme: {
                    primary: "var(--color-risk-critical)",
                    secondary: "var(--color-soft-ivory)",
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
