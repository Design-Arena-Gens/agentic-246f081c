import { NextResponse } from "next/server";
import { z } from "zod";
import { appendEvent, getLeads, updateLead } from "@/lib/store";

const responseSchema = z
  .object({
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

  const parsed = responseSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const updated = await updateLead(lead.id, (current) => ({
    ...current,
    status: "responded",
    nextActionAt: undefined,
  }));

  if (updated) {
    await appendEvent(lead.id, {
      type: "response_recorded",
      note: parsed.data?.note,
    });
  }

  return NextResponse.json({ lead: updated ?? lead });
}
