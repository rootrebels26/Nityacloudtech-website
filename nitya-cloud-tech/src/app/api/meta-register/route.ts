import { NextResponse } from "next/server";
import {db} from "@/lib/db";

export async function POST(req: Request) {
  try {
    const body = await req.json();

    const {
      fullName,
      email,
      phone,
      college,
      qualification,
      currentYear,
      course,
    } = body;

    // Basic Validation
    if (
      !fullName ||
      !email ||
      !phone ||
      !college ||
      !qualification ||
      !currentYear ||
      !course
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Please fill all required fields.",
        },
        {
          status: 400,
        }
      );
    }

    const query = `
      INSERT INTO metastudent_leads
      (
        full_name,
        email,
        phone,
        college,
        qualification,
        current_year,
        course
      )
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `;

    await db.execute(query, [
      fullName,
      email,
      phone,
      college,
      qualification,
      currentYear,
      course,
    ]);

    return NextResponse.json({
      success: true,
      message: "Registration Successful",
    });
  } catch (error) {
    console.error(error);

    return NextResponse.json(
      {
        success: false,
        message: "Something went wrong.",
      },
      {
        status: 500,
      }
    );
  }
}