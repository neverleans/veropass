import type { Metadata, Viewport } from "next";
import "./globals.css";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

export const viewport: Viewport = {
  themeColor: "#080e1a",
  colorScheme: "dark",
};

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  applicationName: "VeroPass",
  title: {
    default: "VeroPass · Onboarding Internacional em 5 Minutos",
    template: "%s · VeroPass",
  },
  description:
    "Cross-border KYC onboarding in under 5 minutes with Document Vault, Human-in-the-Loop Compliance AI Agent (PAUSE), and Zero-PII SD-JWT Verifiable Credentials.",
  keywords: [
    "VeroPass",
    "Onboarding Internacional",
    "KYC",
    "Compliance IA",
    "Human-in-the-Loop",
    "Zero-PII",
    "SD-JWT",
    "Verifiable Credentials",
    "HackLab Glina 2026",
  ],
  authors: [{ name: "Lucas Ventavele Ribeiro" }],
  openGraph: {
    type: "website",
    siteName: "VeroPass",
    locale: "pt_BR",
    alternateLocale: ["en_US"],
    title: "VeroPass · Onboarding Internacional em 5 Minutos",
    description:
      "KYC inteligente em menos de 5 minutos, Cofre de Documentos com OCR e busca NL, Agente de Compliance IA (PAUSE) e Passaporte Zero-PII SD-JWT.",
    images: [
      {
        url: "/brand/veropass-og.jpg",
        width: 1376,
        height: 768,
        alt: "VeroPass — Onboarding Internacional em 5 Minutos (HackLab Glina 2026 · Desafio 04)",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "VeroPass · Onboarding Internacional em 5 Minutos",
    description:
      "KYC inteligente em menos de 5 minutos, Cofre de Documentos com OCR, Compliance IA (PAUSE) e Passaporte Zero-PII SD-JWT.",
    images: ["/brand/veropass-og.jpg"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <head>
        <link
          href="https://api.fontshare.com/v2/css?f[]=clash-display@500,600,700&f[]=satoshi@400,500,700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-[#080e1a] text-slate-100 selection:bg-emerald-500/30 selection:text-emerald-200">
        {/* Architectural grid hairlines & dot-matrix echoing the VeroPass cover identity */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 opacity-[0.04] bg-[linear-gradient(to_right,#94a3b8_1px,transparent_1px),linear-gradient(to_bottom,#94a3b8_1px,transparent_1px)] [background-size:120px_120px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 opacity-[0.04] bg-[radial-gradient(#e2e8f0_1px,transparent_1px)] [background-size:20px_20px]"
        />
        {/* Signature left emerald & right cyan aurora ambient orbs */}
        <div
          aria-hidden="true"
          className="animate-orb pointer-events-none fixed -left-24 -top-24 z-0 h-[460px] w-[460px] rounded-full bg-emerald-500/15 blur-[130px]"
        />
        <div
          aria-hidden="true"
          className="animate-orb pointer-events-none fixed -right-24 top-1/4 z-0 h-[440px] w-[440px] rounded-full bg-cyan-500/15 blur-[140px]"
        />
        <div className="relative z-10">{children}</div>
      </body>
    </html>
  );
}
