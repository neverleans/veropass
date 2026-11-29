import { NextResponse } from "next/server";
import { inspectOnChainRegistry } from "@/infrastructure/onchain-anchor";

export async function GET() {
  const status = await inspectOnChainRegistry();
  return NextResponse.json(status);
}
