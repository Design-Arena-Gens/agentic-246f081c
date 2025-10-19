import { NextResponse } from "next/server";
import { runAutomation } from "@/lib/automation";

export async function POST() {
  const result = await runAutomation();
  return NextResponse.json(result);
}

export async function GET() {
  const result = await runAutomation();
  return NextResponse.json(result);
}
