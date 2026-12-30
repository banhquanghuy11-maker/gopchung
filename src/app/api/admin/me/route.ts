import { NextResponse, connection } from "next/server";
import { getCurrentAdminUser } from "@/lib/adminAuth";

export async function GET() {
  await connection();
  const admin = await getCurrentAdminUser();
  return NextResponse.json({ isAdmin: Boolean(admin) });
}
