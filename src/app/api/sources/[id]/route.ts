import { NextResponse } from "next/server";
import { getSyntheticSourceById } from "@/domain/compliance-agent/public-sources";

/**
 * Real clickable synthetic public source dossier endpoint (`/api/sources/[id]`).
 * Returns structured FICTÍCIO public-registry evidence inspected by the Compliance sub-agents.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const record = getSyntheticSourceById(id);
  if (!record) {
    return NextResponse.json({ error: "Synthetic source record not found" }, { status: 404 });
  }
  return NextResponse.json(record);
}
