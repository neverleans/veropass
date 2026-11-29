import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "VeroPass · Onboarding Internacional em 5 Minutos",
    short_name: "VeroPass",
    description:
      "Cross-border KYC onboarding in under 5 minutes with Document Vault, Human-in-the-Loop AI Compliance Agent (PAUSE), and Zero-PII SD-JWT Verifiable Credentials.",
    start_url: "/",
    display: "standalone",
    lang: "pt-BR",
    background_color: "#080e1a",
    theme_color: "#080e1a",
    icons: [
      {
        src: "/brand/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/brand/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/brand/veropass-icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
