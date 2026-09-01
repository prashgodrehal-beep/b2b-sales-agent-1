import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/db/supabase";
import { getClientConfigByName } from "@/lib/db/client-config";
import type { ClientConfig } from "@/lib/agents/shared/types";

export async function GET(request: NextRequest) {
  const clientName = request.nextUrl.searchParams.get("client_name")?.trim() || "LeadSoc";
  try {
    const config = await getClientConfigByName(clientName);
    if (!config) {
      return NextResponse.json({ error: `No client config found for "${clientName}".` }, { status: 404 });
    }
    return NextResponse.json({ config });
  } catch (err) {
    console.error("Failed to load client config:", err);
    return NextResponse.json({ error: "Failed to load client config." }, { status: 500 });
  }
}

// Body is the full ClientConfig shape minus client_id (that's fixed once created).
export async function PUT(request: NextRequest) {
  let body: Omit<ClientConfig, "client_id">;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (!body.client_name?.trim() || !body.what_we_sell?.trim()) {
    return NextResponse.json({ error: "client_name and what_we_sell are required." }, { status: 400 });
  }

  try {
    const supabase = createServerSupabaseClient();
    const { error } = await supabase
      .from("client_configs")
      .update({
        what_we_sell: body.what_we_sell,
        icp: body.icp,
        qualification_thresholds: body.qualification_thresholds,
        strategic_account_exceptions: body.strategic_account_exceptions,
        branding: body.branding,
      })
      .eq("client_name", body.client_name);

    if (error) {
      return NextResponse.json({ error: `Failed to update client config: ${error.message}` }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Failed to update client config:", err);
    return NextResponse.json({ error: "Failed to update client config." }, { status: 500 });
  }
}
