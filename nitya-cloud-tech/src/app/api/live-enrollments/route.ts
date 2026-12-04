import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2";
import mysql from "mysql2/promise";

export async function GET() {
  let connection;

  try {
    connection = await mysql.createConnection({
      host: process.env.DB_HOST,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
    });

    const baseWhere = `
      courseSlug = 'microsoft-fabric-data-engineer'
      AND type = 'live'
      AND paymentStatus = 'success'
    `;

    const [nameRows] = await connection.execute<RowDataPacket[]>(`
      SELECT name, createdAt
      FROM recorded_registration
      WHERE ${baseWhere}
      ORDER BY createdAt DESC
      LIMIT 20
    `);

    const [totalRows] = await connection.execute<RowDataPacket[]>(`
      SELECT COUNT(*) AS total
      FROM recorded_registration
      WHERE ${baseWhere}
    `);

    const [todayRows] = await connection.execute<RowDataPacket[]>(`
      SELECT COUNT(*) AS todayTotal
      FROM recorded_registration
      WHERE ${baseWhere}
      AND DATE(createdAt) = CURDATE()
    `);

    const [recentRows] = await connection.execute<RowDataPacket[]>(`
      SELECT COUNT(*) AS recentTotal
      FROM recorded_registration
      WHERE ${baseWhere}
      AND createdAt >= DATE_SUB(NOW(), INTERVAL 10 MINUTE)
    `);

    return NextResponse.json({
      success: true,
      names: nameRows.map((row) => String(row.name || "")).filter(Boolean),
      total: totalRows?.[0]?.total || 0,
      todayTotal: todayRows?.[0]?.todayTotal || 0,
      recentTotal: recentRows?.[0]?.recentTotal || 0,
    });
  } catch (error) {
    console.error("Live enrollment API error:", error);

    return NextResponse.json({
      success: false,
      names: [],
      total: 0,
      todayTotal: 0,
      recentTotal: 0,
    });
  } finally {
    if (connection) {
      await connection.end();
    }
  }
}