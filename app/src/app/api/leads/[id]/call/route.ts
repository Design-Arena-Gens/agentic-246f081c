import { NextResponse } from "next/server";
import { z } from "zod";
import { appendEvent, getLeads, updateLead } from "@/lib/store";
import { initiateVoiceCall } from "@/lib/voice";
import { getCallScript } from "@/lib/automation";

const payloadSchema = z
  .object({
    script: z.string().optional(),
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
  if (!lead.phone) {
    return NextResponse.json(
      { error: "Lead does not have a phone number" },
      { status: 400 }
    );
  }

  const parsed = payloadSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const script = parsed.data?.script ?? getCallScript(lead);

  try {
    await initiateVoiceCall({ to: lead.phone, script });
  } catch (error) {
    await appendEvent(lead.id, {
      type: "call_failed",
      note: error instanceof Error ? error.message : "Call failed.",
    });
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Unknown call error",
      },
      { status: 500 }
    );
  }

  const updated = await updateLead(lead.id, (current) => ({
    ...current,
    status: "call_in_progress",
    callScript: script,
    lastCallAt: new Date().toISOString(),
    nextActionAt: undefined,
  }));

  if (updated) {
    await appendEvent(lead.id, {
      type: "call_started",
      metadata: { phone: lead.phone },
    });
  }

  return NextResponse.json({ lead: updated ?? lead });
}
