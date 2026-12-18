import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { PwaRegistration } from "@/components/pwa-registration";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Libertad OS",
  description: "Sistema personal para medir el camino a la libertad financiera.",
  applicationName: "Libertad OS",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Libertad",
  },
};

export const viewport: Viewport = {
  themeColor: "#14532d",
  colorScheme: "dark light",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        {/* Apply the saved preference before the first paint. */}
        <script dangerouslySetInnerHTML={{ __html: `
          try {
            const theme = localStorage.getItem("libertad.appearance");
            if (theme === "light" || theme === "system") {
              document.documentElement.dataset.theme = theme;
            }
          } catch {}
        ` }} />
      </head>
      <body
        className="min-h-full flex flex-col"
        suppressHydrationWarning
      >
        <PwaRegistration />
        {children}
      </body>
    </html>
  );
}
