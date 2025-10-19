import { NextResponse } from "next/server";
import { z } from "zod";
import { appendEvent, getLeads, updateLead } from "@/lib/store";

const schema = z
  .object({
    outcome: z.enum(["completed", "failed"]).default("completed"),
    note: z.string().optional(),
  })
  .optional();

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const leads = await getLeads();
  const lead = leads.find((item) => item.id === id);
  if (!lead) {
    return NextResponse.json({ error: "Lead not found" }, { status: 404 });
  }

  const parsed = schema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const outcome = parsed.data?.outcome ?? "completed";

  const updated = await updateLead(lead.id, (current) => ({
    ...current,
    status: outcome === "completed" ? "call_completed" : "failed",
  }));

  if (updated) {
    await appendEvent(lead.id, {
      type: outcome === "completed" ? "call_completed" : "call_failed",
      note: parsed.data?.note,
    });
  }

  return NextResponse.json({ lead: updated ?? lead });
}
