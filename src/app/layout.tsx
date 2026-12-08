import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { PwaRegister } from "@/components/providers/pwa-register";
import { QueryProvider } from "@/components/providers/query-provider";
import { ToastViewport } from "@/components/ui/toast";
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
  title: {
    default: "SCRE — Una nueva perspectiva",
    template: "%s | SCRE Sistema Modular",
  },
  description:
    "Una plataforma modular con perspectiva geográfica y seguridad por diseño para tu organización.",
  appleWebApp: {
    capable: true,
    title: "GFW SCRE",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: "#113323",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es-MX"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body>
        <a href="#main-content" className="skip-link">
          Saltar al contenido
        </a>
        <PwaRegister />
        <QueryProvider>{children}</QueryProvider>
        <ToastViewport />
      </body>
    </html>
  );
}
