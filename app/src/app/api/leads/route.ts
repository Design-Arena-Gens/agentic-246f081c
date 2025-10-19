import { NextResponse } from "next/server";
import { z } from "zod";
import { createLead, getLeads } from "@/lib/store";

const leadSchema = z.object({
  fullName: z.string().min(3),
  company: z.string().optional(),
  email: z.string().email(),
  phone: z
    .string()
    .regex(/^\+?[0-9\s\-().]{7,}$/)
    .optional(),
  emailSubject: z.string().optional(),
  emailBody: z.string().optional(),
  callScript: z.string().optional(),
});

export async function GET() {
  const leads = await getLeads();
  return NextResponse.json({ leads });
}

export async function POST(request: Request) {
  const payload = await request.json();
  const parsed = leadSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const lead = await createLead(parsed.data);
  return NextResponse.json({ lead });
}
