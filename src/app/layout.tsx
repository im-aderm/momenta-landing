import type { Metadata } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-sans-family",
  subsets: ["latin"],
  display: "swap",
});

const playfair = Playfair_Display({
  variable: "--font-serif-family",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Momenta — Collective Memory Infrastructure",
  description: "Momenta is a pioneering platform for collective memory infrastructure. Every guest. Every angle. One story. Engineered with biometric security and intelligent curation.",
  keywords: ["Momenta", "collective memory", "biometric infrastructure", "ephemeral storage", "image compression", "curation engine"],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${playfair.variable}`}>
      <body>{children}</body>
    </html>
  );
}
