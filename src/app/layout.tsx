import type { Metadata, Viewport } from "next";
import { Cinzel, Cormorant_Garamond, Inter } from "next/font/google";
import "./globals.css";

const cinzel = Cinzel({ subsets: ["latin", "latin-ext"], variable: "--font-cinzel", weight: ["400", "600", "700"] });
const cormorant = Cormorant_Garamond({ subsets: ["latin", "latin-ext"], variable: "--font-cormorant", weight: ["400", "500", "600"], style: ["normal", "italic"] });
const inter = Inter({ subsets: ["latin", "latin-ext"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: { default: "CHRONICLES", template: "%s · CHRONICLES" },
  description: "Türkçe D&D platformu: yapay zekâ Dungeon Master ile solo maceralar, kendi dünyanı ve senaryolarını yarat.",
};

export const viewport: Viewport = {
  themeColor: "#0d0a08",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr" className={`${cinzel.variable} ${cormorant.variable} ${inter.variable}`}>
      <body>{children}</body>
    </html>
  );
}
