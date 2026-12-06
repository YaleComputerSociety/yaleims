"use client";

import { Inter } from "next/font/google";
import "./globals.css";
import NavBar from "@/components/layout/NavBar";
import { useEffect } from "react";
import { SessionProvider } from "@/context/SessionContext";
import FiltersProvider from "@/context/FiltersContext";
import { ThemeProvider } from "next-themes";
import Footer from "@/components/layout/Footer";
import { initAnalytics } from "@/lib/firebase";
import React from "react";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { SeasonProvider } from "@/context/SeasonContext";
import { NavbarProvider, useNavbar } from "@/context/NavbarContext";
import AnalyticsListener from "@/components/layout/AnalyticsListener";
import AffiliationNotice from "@/components/layout/AffiliationNotice";

const inter = Inter({ subsets: ["latin"] });

function InnerLayout({ children }: { children: React.ReactNode }) {
  const { collapsed } = useNavbar();
  useEffect(() => {
    initAnalytics();
  }, []);

  return (
    // Around the menu as well: its Special Games group lists the current season's events.
    <SeasonProvider>
      <div
        className={`flex flex-col transition-all duration-200 min-h-screen md:grid ${
          collapsed
            ? "md:grid-cols-[0.05fr_0.95fr]"
            : "md:grid-cols-[0.16fr_0.84fr]"
        }`}
      >
        <div className="transition-all duration-200">
          <NavBar />
        </div>
        <div className="transition-all duration-200">
          {children}
          <AffiliationNotice />
          <Footer />
        </div>
        <ToastContainer />
      </div>
    </SeasonProvider>
  );
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SessionProvider>      
      <FiltersProvider>
        <NavbarProvider>
          <html lang="en" suppressHydrationWarning>
            <head>
              <title>Yale IMs</title>
              <link rel="icon" href="/favicon.ico" />
              <meta property="og:title" content="Yale IMs" />
            </head>
            <body className={`${inter.className}`}>
              <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
                <AnalyticsListener />
                <InnerLayout>{children}</InnerLayout>
              </ThemeProvider>
            </body>
          </html>
        </NavbarProvider>
      </FiltersProvider>
    </SessionProvider>
  );
}
