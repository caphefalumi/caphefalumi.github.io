import type { Metadata, Viewport } from "next";
import { Geist_Mono, Host_Grotesk } from "next/font/google";
import "./globals.css";

const host = Host_Grotesk({ variable: "--font-host", subsets: ["latin", "latin-ext"] });
const mono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

const description =
  "Software developer in Ho Chi Minh City. Backends, developer tools, and a watch that counts your reps.";

export const metadata: Metadata = {
  metadataBase: new URL("https://caphefalumi.github.io"),
  title: "Dang Duy Toan, software developer",
  description,
  openGraph: { title: "Dang Duy Toan", description, url: "/", type: "website", images: ["/og.jpg"] },
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = { themeColor: "#141517" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${host.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
