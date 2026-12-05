import fs from "node:fs";
import path from "node:path";

export interface OnChainRegistryStatus {
  networkName: "Base Sepolia";
  chainId: 84532;
  rpcUrl: string;
  contractAddress: string | null;
  explorerUrl: string | null;
  basescanUrl: string | null;
  mode: "live_testnet" | "ready_to_deploy";
  contractDeployedOnRpc: boolean;
  zeroPiiGuarantee: string;
  soliditySource: string;
}

const DEFAULT_BASE_SEPOLIA_RPC = "https://sepolia.base.org";
const DEFAULT_ELIGIBILITY_REGISTRY_ADDRESS = "0x64b808959264a75F88742847598f2F134935057a";

function readContractSource(): string {
  try {
    return fs.readFileSync(
      path.join(process.cwd(), "contracts", "EligibilityRegistry.sol"),
      "utf8",
    );
  } catch {
    return "// contracts/EligibilityRegistry.sol (MIT — Zero-PII Eligibility Registry)";
  }
}

/**
 * Checks Base Sepolia EligibilityRegistry deployment via native JSON-RPC fetch
 * (zero heavy Web3 SDKs, zero copyleft dependencies, graceful offline degradation).
 */
export async function inspectOnChainRegistry(): Promise<OnChainRegistryStatus> {
  const rpcUrl = process.env.BASE_SEPOLIA_RPC_URL?.trim() || DEFAULT_BASE_SEPOLIA_RPC;
  const envAddress = process.env.NEXT_PUBLIC_ELIGIBILITY_REGISTRY_ADDRESS;
  const rawAddress =
    envAddress !== undefined ? envAddress.trim() : DEFAULT_ELIGIBILITY_REGISTRY_ADDRESS;
  const validAddress = /^0x[a-fA-F0-9]{40}$/.test(rawAddress) ? rawAddress : null;

  let contractDeployedOnRpc = false;
  if (validAddress) {
    try {
      const res = await fetch(rpcUrl, {
        method: "POST",
        headers: { "content-type": "application/json" },
        signal: AbortSignal.timeout(4000),
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "eth_getCode",
          params: [validAddress, "latest"],
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as { result?: string };
        contractDeployedOnRpc = Boolean(json.result && json.result !== "0x");
      }
    } catch {
      contractDeployedOnRpc = false;
    }
  }

  return {
    networkName: "Base Sepolia",
    chainId: 84532,
    rpcUrl,
    contractAddress: validAddress,
    explorerUrl: validAddress
      ? `https://base-sepolia.blockscout.com/address/${validAddress}?tab=contract`
      : null,
    basescanUrl: validAddress
      ? `https://sepolia.basescan.org/address/${validAddress}`
      : null,
    mode: validAddress && contractDeployedOnRpc ? "live_testnet" : "ready_to_deploy",
    contractDeployedOnRpc,
    zeroPiiGuarantee:
      "Stores ONLY (wallet => eligible: bool, commitmentHash: bytes32, updatedAt: uint64). Zero personal data on-chain.",
    soliditySource: readContractSource(),
  };
}
