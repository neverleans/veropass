import crypto from "node:crypto";
import { exportJWK, generateKeyPair } from "jose";

async function main() {
  const sessionSecret = crypto.randomBytes(32).toString("base64url");
  const { privateKey } = await generateKeyPair("EdDSA", { crv: "Ed25519", extractable: true });
  const privJwk = await exportJWK(privateKey);
  privJwk.kid = "veropass-issuer-ed25519-v1";
  privJwk.alg = "EdDSA";

  console.log("# Copy & paste these into Vercel -> Project Settings -> Environment Variables\n");
  console.log(`VEROPASS_SESSION_SECRET=${sessionSecret}`);
  console.log(`VEROPASS_ISSUER_PRIVATE_JWK=${JSON.stringify(privJwk)}`);
  console.log("# Optional (enables live LLM-assisted mode with Zero-SPOF deterministic fallback):");
  console.log("# GEMINI_API_KEY=your_gemini_api_key");
  console.log("# NEXT_PUBLIC_APP_URL=https://veropass.vercel.app");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
