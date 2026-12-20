import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/db";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    service: "agrostock",
    version: "0.1.0",
    databaseConfigured: isDatabaseConfigured(),
    demoMode: process.env.NEXT_PUBLIC_DEMO_MODE !== "false",
  });
}
