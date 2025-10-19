import { NextResponse } from "next/server";
import { z } from "zod";
import { appendEvent, getLeads, updateLead } from "@/lib/store";
import { sendColdEmail } from "@/lib/email";
import { getEmailTemplate } from "@/lib/automation";

const bodySchema = z
  .object({
    subject: z.string().optional(),
    html: z.string().optional(),
    text: z.string().optional(),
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

  const parsed = bodySchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { subject, body } = getEmailTemplate(lead);
  const finalSubject = parsed.data?.subject ?? subject;
  const finalHtml = parsed.data?.html ?? body;
  const finalText = parsed.data?.text;

  try {
    await sendColdEmail({
      to: lead.email,
      subject: finalSubject,
      html: finalHtml,
      text: finalText,
    });
  } catch (error) {
    await appendEvent(lead.id, {
      type: "email_failed",
      note: error instanceof Error ? error.message : "Failed to send email.",
    });
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Unknown email send error",
      },
      { status: 500 }
    );
  }

  const updated = await updateLead(lead.id, (current) => ({
    ...current,
    status: "email_sent",
    emailSubject: finalSubject,
    emailBody: finalHtml,
    lastEmailSentAt: new Date().toISOString(),
    nextActionAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
  }));

  if (updated) {
    await appendEvent(lead.id, {
      type: "email_sent",
      metadata: { subject: finalSubject },
    });
  }

  return NextResponse.json({ lead: updated ?? lead });
}
