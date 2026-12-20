import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { DemoStoreProvider } from "@/components/DemoStoreProvider";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "AgroStock — Gestión de Stock y Cuenta Corriente para Agronomías",
  description:
    "SaaS multiempresa con libro mayor inmutable de stock (stock_ledger), roles en servidor, auditoría completa e importación directa desde AgroScan AI.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="font-sans min-h-screen bg-[var(--surface-canvas)] text-[var(--ink-primary)]">
        <DemoStoreProvider>{children}</DemoStoreProvider>
      </body>
    </html>
  );
}
