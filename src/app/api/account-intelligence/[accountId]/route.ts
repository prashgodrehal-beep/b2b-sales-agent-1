import { NextRequest, NextResponse } from "next/server";
import { getAccountIntelligenceById } from "@/lib/db/account-intelligence-repo";
import { getLatestQualificationByAccountId } from "@/lib/db/prospecting-repo";

export async function GET(request: NextRequest, { params }: { params: Promise<{ accountId: string }> }) {
  const { accountId } = await params;

  try {
    const accountIntelligence = await getAccountIntelligenceById(accountId);
    if (!accountIntelligence) {
      return NextResponse.json({ error: `No Account Intelligence found for account_id "${accountId}".` }, { status: 404 });
    }

    const latestQualification = await getLatestQualificationByAccountId(accountId);

    return NextResponse.json({
      brief: accountIntelligence.brief,
      qualification: latestQualification
        ? { ...latestQualification.qualification, qualification_id: latestQualification.qualification_id }
        : null,
    });
  } catch (err) {
    console.error("Failed to load account intelligence:", err);
    return NextResponse.json({ error: "Failed to load account intelligence." }, { status: 500 });
  }
}
