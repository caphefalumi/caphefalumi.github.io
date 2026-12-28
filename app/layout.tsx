import type { Metadata, Viewport } from "next";
import { Figtree, Geist_Mono } from "next/font/google";
import "./globals.css";

const figtree = Figtree({ variable: "--font-figtree", subsets: ["latin", "latin-ext"] });
const mono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

const description = "Software developer in Ho Chi Minh City. Play the chess engine I wrote, see a neural network count squats, and look at the rest of my work.";

export const metadata: Metadata = {
  metadataBase: new URL("https://caphefalumi.github.io"),
  title: "Dang Duy Toan, software developer",
  description,
  openGraph: { title: "Dang Duy Toan, software developer", description, url: "/", type: "website", images: [{ url: "/og.jpg", width: 1200, height: 630, alt: "A marble chessboard in window light" }] },
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = { themeColor: "#d0d6d9" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${figtree.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
