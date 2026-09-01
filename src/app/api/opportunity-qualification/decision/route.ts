import { NextRequest, NextResponse } from "next/server";
import { recordHumanDecision, type HumanDecision } from "@/lib/db/opportunity-qualification-repo";

const VALID_DECISIONS: HumanDecision[] = ["APPROVE", "SEND_BACK_FOR_RESEARCH", "NURTURE", "REJECT"];

interface RequestBody {
  qualification_id: string;
  decision: HumanDecision;
}

export async function POST(request: NextRequest) {
  let body: RequestBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (!body.qualification_id?.trim()) {
    return NextResponse.json({ error: "qualification_id is required." }, { status: 400 });
  }
  if (!VALID_DECISIONS.includes(body.decision)) {
    return NextResponse.json({ error: `decision must be one of: ${VALID_DECISIONS.join(", ")}` }, { status: 400 });
  }

  try {
    await recordHumanDecision(body.qualification_id.trim(), body.decision);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Failed to record human decision:", err);
    return NextResponse.json({ error: "Could not record the decision." }, { status: 500 });
  }
}
