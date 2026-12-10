import type { Metadata, Viewport } from "next";
import "./globals.css";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0b0e14" },
    { media: "(prefers-color-scheme: light)", color: "#f5f6f8" },
  ],
  colorScheme: "dark light",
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
    url: "/",
    siteName: "VeroPass",
    locale: "pt_BR",
    alternateLocale: ["en_US"],
    title: "VeroPass · Onboarding Internacional em 5 Minutos",
    description:
      "KYC inteligente em menos de 5 minutos, Cofre de Documentos com OCR e busca NL, Agente de Compliance IA (PAUSE) e Passaporte Zero-PII SD-JWT.",
    images: [
      {
        url: "/brand/veropass-og.jpg",
        width: 1200,
        height: 630,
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

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('vp-theme');if(t==='light'||t==='dark'){document.documentElement.dataset.theme=t;}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <link
          href="https://api.fontshare.com/v2/css?f[]=clash-display@500,600,700&f[]=satoshi@400,500,700&display=swap"
          rel="stylesheet"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-[var(--vp-bg)] text-[var(--vp-text)] selection:bg-emerald-500/25 selection:text-[var(--vp-text)]">
        {children}
      </body>
    </html>
  );
}
