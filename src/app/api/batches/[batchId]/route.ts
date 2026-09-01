import { NextRequest, NextResponse } from "next/server";
import { getBatchItems } from "@/lib/db/batch-repo";

export async function GET(request: NextRequest, { params }: { params: Promise<{ batchId: string }> }) {
  const { batchId } = await params;
  try {
    const items = await getBatchItems(batchId);
    return NextResponse.json({ items });
  } catch (err) {
    console.error("Failed to load batch:", err);
    return NextResponse.json({ error: "Failed to load batch." }, { status: 500 });
  }
}
