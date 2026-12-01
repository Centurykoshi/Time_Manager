import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "./components/ThemeProvider";
import { TooltipProvider } from "./components/ui/tooltip";
import { Toaster } from "sonner";
import { HomeShortcut } from "./components/HomeShortcut";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: "FocusFlow",
  description: "A FocusFlow dashboard for focused work, tasks, goals, and study sessions.",
  icons: {
    icon: "/focusflow-icon.png",
    apple: "/focusflow-icon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <body>
        <ThemeProvider>
          <TooltipProvider>
            <HomeShortcut />
            {children}
            <Toaster
              position="top-right"
              offset={72}
              toastOptions={{
                classNames: {
                  success: "border border-primary/60 bg-transparent text-primary",
                },
              }}
            />
          </TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
