import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2";

import { currentAdmin } from "@/lib/adminSession";
import { db } from "@/lib/db";

const ALLOWED_STATUSES = new Set([
  "New",
  "Contacted",
  "Follow Up",
  "Converted",
  "Not Interested",
]);

async function isPlatformAdmin(): Promise<boolean> {
  const session = await currentAdmin();
  return session !== null && (session.role === "SUPER_ADMIN" || session.role === "ADMIN");
}

export async function GET() {
  if (!(await isPlatformAdmin())) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  try {
    const [leads] = await db.execute<RowDataPacket[]>(`
      SELECT
        id,
        name,
        phone,
        interest,
        message,
        status,
        notes,
        source,
        created_at,
        updated_at
      FROM chatbot_leads
      ORDER BY created_at DESC
      LIMIT 500
    `);

    const [stats] = await db.execute<RowDataPacket[]>(`
      SELECT
        COUNT(*) AS totalLeads,
        SUM(CASE WHEN status = 'New' THEN 1 ELSE 0 END) AS newLeads,
        SUM(CASE WHEN status = 'Contacted' THEN 1 ELSE 0 END) AS contactedLeads,
        SUM(CASE WHEN status = 'Follow Up' THEN 1 ELSE 0 END) AS followUpLeads,
        SUM(CASE WHEN status = 'Converted' THEN 1 ELSE 0 END) AS convertedLeads,
        SUM(CASE WHEN status = 'Not Interested' THEN 1 ELSE 0 END) AS notInterestedLeads
      FROM chatbot_leads
    `);

    return NextResponse.json({
      success: true,
      leads,
      stats: Array.isArray(stats) ? stats[0] : {},
    });
  } catch (error) {
    console.error("Admin chatbot leads GET error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to fetch leads" },
      { status: 500 },
    );
  }
}

export async function PATCH(req: Request) {
  if (!(await isPlatformAdmin())) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id, status, notes } = (await req.json()) as {
      id?: number;
      status?: string;
      notes?: string;
    };

    if (!id || !status || !ALLOWED_STATUSES.has(status)) {
      return NextResponse.json(
        { success: false, message: "Valid lead id and status are required" },
        { status: 400 },
      );
    }

    await db.execute(
      `UPDATE chatbot_leads SET status = ?, notes = ? WHERE id = ?`,
      [status, String(notes || "").slice(0, 2000), Number(id)],
    );

    return NextResponse.json({
      success: true,
      message: "Lead updated successfully",
    });
  } catch (error) {
    console.error("Admin chatbot leads PATCH error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to update lead" },
      { status: 500 },
    );
  }
}
