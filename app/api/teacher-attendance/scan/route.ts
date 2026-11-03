import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function POST(req: NextRequest) {
  try {
    const { qr_token } = await req.json();

    if (!qr_token || typeof qr_token !== "string") {
      return NextResponse.json(
        { message: "Invalid or missing card token." },
        { status: 400 }
      );
    }

    // 1. Fetch teacher from database
    const { data: teacher, error: teacherError } = await supabase
      .from("teachers")
      .select("id, employee_id, name, department, designation, is_active")
      .eq("qr_token", qr_token.trim())
      .single();

    if (teacherError || !teacher) {
      return NextResponse.json(
        { message: "Unrecognized Teacher Card. Card is not registered." },
        { status: 404 }
      );
    }

    if (!teacher.is_active) {
      return NextResponse.json(
        { message: `Faculty account for ${teacher.name} is inactive. Contact Admin.` },
        { status: 403 }
      );
    }

    // 2. Current Time Calculation in Minutes from Midnight
    const now = new Date();
    const currentHours = now.getHours();
    const currentMinutes = now.getMinutes();
    const totalMinutesNow = currentHours * 60 + currentMinutes;

    // Time boundaries (in minutes from midnight)
    const T_07_00 = 7 * 60;       // 420 mins (07:00 AM)
    const T_08_30 = 8 * 60 + 30;  // 510 mins (08:30 AM)
    const T_09_15 = 9 * 60 + 15;  // 555 mins (09:15 AM)
    const T_17_00 = 17 * 60;      // 1020 mins (05:00 PM)

    const formattedTime = now.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });

    const today = now.toISOString().split("T")[0];

    // Check if the kiosk is even open for the day
    if (totalMinutesNow < T_07_00) {
      return NextResponse.json(
        { message: `School gate kiosk opens at 07:00 AM. Current time is ${formattedTime}.` },
        { status: 400 }
      );
    }

    if (totalMinutesNow > T_17_00) {
      return NextResponse.json(
        { message: `Attendance kiosk closed for today at 05:00 PM. Current time is ${formattedTime}.` },
        { status: 400 }
      );
    }

    // 3. Check today's existing attendance record
    const { data: existingAttendance } = await supabase
      .from("teacher_attendance")
      .select("*")
      .eq("teacher_id", teacher.id)
      .eq("attendance_date", today)
      .maybeSingle();

    // ==========================================
    // CASE A: TEACHER IS CHECKING IN (FIRST SCAN)
    // ==========================================
    if (!existingAttendance) {
      // Rule: Check-in is only allowed between 07:00 AM and 09:15 AM
      if (totalMinutesNow > T_09_15) {
        return NextResponse.json(
          {
            message: `Check-in time closed at 09:15 AM. You cannot mark check-in at ${formattedTime}. Status: Marked as Absent.`,
            teacher: { name: teacher.name, employeeId: teacher.employee_id },
          },
          { status: 400 }
        );
      }

      // Check-in status determination:
      // 07:00 to 08:30 => Present
      // 08:31 to 09:15 => Late
      const status = totalMinutesNow <= T_08_30 ? "Present" : "Late";

      const { error: insertError } = await supabase
        .from("teacher_attendance")
        .insert({
          teacher_id: teacher.id,
          attendance_date: today,
          check_in: now.toISOString(),
          status: status,
        });

      if (insertError) {
        return NextResponse.json(
          { message: "Database error recording punch in." },
          { status: 500 }
        );
      }

      return NextResponse.json({
        type: "PUNCH_IN",
        message: status === "Present"
          ? `Welcome! Check-in successful on time at ${formattedTime}.`
          : `Checked in at ${formattedTime}. You are marked as Late (After 08:30 AM).`,
        teacher: {
          name: teacher.name,
          employeeId: teacher.employee_id,
          department: teacher.department,
        },
        time: formattedTime,
        status: status,
      });
    }

    // ===========================================
    // CASE B: TEACHER IS CHECKING OUT (SECOND SCAN)
    // ===========================================
    // Cooldown check (prevent accidental double tap within 2 minutes)
    const checkInDate = new Date(existingAttendance.check_in);
    if ((now.getTime() - checkInDate.getTime()) / 1000 < 120) {
      return NextResponse.json(
        {
          message: `Already checked in at ${checkInDate.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}. Please wait before scanning again.`,
          teacher: { name: teacher.name },
        },
        { status: 429 }
      );
    }

    // Calculate total working hours
    const diffMs = now.getTime() - checkInDate.getTime();
    const hours = Math.floor(diffMs / (1000 * 60 * 60));
    const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    const workingHoursStr = `${hours}h ${minutes}m`;

    const { error: updateError } = await supabase
      .from("teacher_attendance")
      .update({
        check_out: now.toISOString(),
        working_hours: workingHoursStr,
        updated_at: now.toISOString(),
      })
      .eq("id", existingAttendance.id);

    if (updateError) {
      return NextResponse.json(
        { message: "Database error updating punch out." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      type: "PUNCH_OUT",
      message: `Checked out successfully at ${formattedTime}. Total Working Duty: ${workingHoursStr}.`,
      teacher: {
        name: teacher.name,
        employeeId: teacher.employee_id,
        department: teacher.department,
      },
      time: formattedTime,
      workingHours: workingHoursStr,
      status: existingAttendance.status,
    });
  } catch {
    return NextResponse.json(
      { message: "Internal server error occurred." },
      { status: 500 }
    );
  }
}