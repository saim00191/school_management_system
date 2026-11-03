import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { qr_token } = body;

    if (!qr_token) {
      return NextResponse.json(
        { success: false, message: 'Invalid or missing QR token.' },
        { status: 400 }
      );
    }

    const cleanToken = String(qr_token).trim();

    // 1. Find student by qr_token or id
    const { data: student, error: studentError } = await supabase
      .from('students')
      .select('id, name, roll_no')
      .or(`qr_token.eq.${cleanToken},id.eq.${cleanToken}`)
      .maybeSingle();

    if (studentError) {
      return NextResponse.json(
        { success: false, message: `Database error (Students): ${studentError.message}` },
        { status: 500 }
      );
    }

    if (!student) {
      return NextResponse.json(
        { success: false, message: `No student record found matching token: "${cleanToken}"` },
        { status: 404 }
      );
    }

    // 2. Compute date and time (Pakistan Standard Time)
    const now = new Date();
    const attendance_date = now.toLocaleDateString('en-CA', { timeZone: 'Asia/Karachi' }); // YYYY-MM-DD
    const day_name = now.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'Asia/Karachi' });
    const check_in_time = now.toLocaleTimeString('en-GB', { timeZone: 'Asia/Karachi' }); // HH:MM:SS

    // 3. Late Check (after 08:15 AM is marked Late)
    const [h, m] = check_in_time.split(':').map(Number);
    const isLate = h > 8 || (h === 8 && m > 15);

    const statusUpper = isLate ? 'Late' : 'Present';
    const statusLower = isLate ? 'late' : 'present';

    // 4. Duplicate Check for same student and date
    const { data: existing, error: existingError } = await supabase
      .from('student_attendance')
      .select('id')
      .eq('student_id', student.id)
      .eq('attendance_date', attendance_date)
      .maybeSingle();

    if (existingError) {
      return NextResponse.json(
        { success: false, message: `Database error (Duplicate Check): ${existingError.message}` },
        { status: 500 }
      );
    }

    if (existing) {
      return NextResponse.json(
        {
          success: false,
          student,
          message: `Attendance for ${student.name} has already been logged today.`,
        },
        { status: 409 }
      );
    }

    // 5. Insert Attendance Record
    let insertResult = await supabase
      .from('student_attendance')
      .insert({
        student_id: student.id,
        student_name: student.name,
        attendance_date: attendance_date,
        day_name: day_name,
        check_in_time: check_in_time,
        status: statusUpper,
        remarks: `Auto Scan: ${student.name}`,
      });

    // Fallback: If DB check constraint requires lowercase status values
    if (insertResult.error && insertResult.error.message.includes('student_attendance_status_check')) {
      insertResult = await supabase
        .from('student_attendance')
        .insert({
          student_id: student.id,
          student_name: student.name,
          attendance_date: attendance_date,
          day_name: day_name,
          check_in_time: check_in_time,
          status: statusLower,
          remarks: `Auto Scan: ${student.name}`,
        });
    }

    if (insertResult.error) {
      return NextResponse.json(
        { success: false, message: `Database Insert Error: ${insertResult.error.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      student,
      time: check_in_time,
      status: statusUpper,
      message: `${student.name} (${statusUpper}) - Attendance successfully recorded.`,
    });

  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown exception occurred.';
    return NextResponse.json(
      { success: false, message: `Server Error: ${message}` },
      { status: 500 }
    );
  }
}