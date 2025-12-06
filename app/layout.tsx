import type { Metadata } from "next";
import { Work_Sans, EB_Garamond, Courier_Prime } from "next/font/google";
import { Toaster } from "sonner";

import { QueryProvider } from "@/components/query-provider";

import "./globals.css";
import { SessionProvider } from "next-auth/react";

export const metadata: Metadata = {
  metadataBase: new URL("https://chat.vercel.ai"),
  title: "System Administracji Prawnej",
  description: "Zaawansowany system zarządzania sprawami administracyjnymi.",
};

export const viewport = {
  maximumScale: 1,
};

const workSans = Work_Sans({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--font-sans",
  weight: ["300", "400", "500", "600", "700"],
});

const ebGaramond = EB_Garamond({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--font-display",
  weight: ["400", "500", "600", "700", "800"],
});

const courierPrime = Courier_Prime({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--font-mono",
  weight: ["400", "700"],
});

const LIGHT_THEME_COLOR = "#f9f7f4";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html 
      className={`${workSans.variable} ${ebGaramond.variable} ${courierPrime.variable}`} 
      lang="pl"
    >
      <head>
        <meta content={LIGHT_THEME_COLOR} name="theme-color" />
      </head>
      <body className="font-sans antialiased">
        <QueryProvider>
          <Toaster position="top-center" />
          <SessionProvider>{children}</SessionProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
