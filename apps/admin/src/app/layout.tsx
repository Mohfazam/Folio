import type { Metadata } from "next";
import { Space_Grotesk, Newsreader } from "next/font/google";
import { QueryProvider } from "@/components/providers/query-provider";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  display: "swap",
});

const newsreader = Newsreader({
  variable: "--font-newsreader",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Foolioo Admin · Founder Operations",
  description: "Internal founder operations console for Foolioo support tickets and system health.",
  robots: {
    index: false,
    follow: false,
  },
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
    apple: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${newsreader.variable} min-h-full antialiased`}
    >
      <body className="min-h-screen overflow-x-clip bg-[#FBF9F2] font-sans text-[#1B1C18]">
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
