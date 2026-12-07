import { NextRequest, NextResponse } from "next/server";
import { revokeCurrentSession } from "@/lib/session";

export async function POST(req: NextRequest) {
  await revokeCurrentSession();
  const url = new URL("/login", req.url);
  return NextResponse.json({ ok: true, data: { redirect: url.pathname } });
}

export async function GET(req: NextRequest) {
  await revokeCurrentSession();
  return NextResponse.redirect(new URL("/login", req.url));
}
