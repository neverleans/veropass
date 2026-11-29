import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "VeroPass · Onboarding Internacional em 5 Minutos",
  description:
    "Cross-border KYC onboarding in under 5 minutes with Document Vault, Human-in-the-Loop Compliance AI Agent (PAUSE), and Zero-PII SD-JWT Verifiable Credentials.",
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
        {/* Subtle dot-grid texture & ambient emerald/cyan aurora orbs */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 opacity-[0.045] bg-[radial-gradient(#e2e8f0_1px,transparent_1px)] [background-size:20px_20px]"
        />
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
