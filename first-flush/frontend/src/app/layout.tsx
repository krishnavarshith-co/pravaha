import type { Metadata } from "next";
import { Geist, Geist_Mono, Inter, Instrument_Serif } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/lib/auth-context";
import { Toaster } from "react-hot-toast";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument-serif",
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Predicting the First Flush — Predict the Storm. Protect the Coast.",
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
      className={`${geistSans.variable} ${geistMono.variable} ${inter.variable} ${instrumentSerif.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-obsidian text-soft-ivory">
        <AuthProvider>
          {children}
          <Toaster
            position="top-right"
            toastOptions={{
              duration: 4200,
              style: {
                background: "#17282D",
                color: "#F6F8F6",
                border: "1px solid rgba(131, 217, 200, 0.22)",
                borderRadius: "12px",
                fontSize: "14px",
                boxShadow: "0 16px 36px rgba(0,0,0,0.45)",
              },
              success: {
                iconTheme: { primary: "#21C9A2", secondary: "#070B10" },
              },
              error: {
                iconTheme: { primary: "#D94545", secondary: "#F6F8F6" },
              },
            }}
          />
        </AuthProvider>
      </body>
    </html>
  );
}
