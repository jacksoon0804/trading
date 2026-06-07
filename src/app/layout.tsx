import type { Metadata } from "next";
import { Inter, Orbitron, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const orbitron = Orbitron({
  subsets: ["latin"],
  variable: "--font-orbitron",
  weight: ["400", "500", "600", "700", "800", "900"],
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"),
  title: "AI Tradeify | AI-Powered Trading Signals",
  description:
    "Premium AI trading signals for crypto and stocks. Real-time buy, sell, and short signals with the fastest market reaction times. 5-minute chart analysis.",
  keywords: [
    "AI trading signals",
    "crypto signals",
    "stock signals",
    "day trading",
    "swing trading",
    "TradingView",
  ],
  openGraph: {
    title: "AI Tradeify | AI-Powered Trading Signals",
    description:
      "Telling you when to buy and sell. Fastest reaction times to the markets.",
    type: "website",
    images: ["/logo.png"],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body
        className={`${inter.variable} ${orbitron.variable} ${jetbrains.variable} font-sans`}
      >
        {children}
      </body>
    </html>
  );
}
