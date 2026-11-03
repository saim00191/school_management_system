import { NextResponse } from "next/server";
import { authenticator } from "otplib";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { supabase } from "@/lib/supabase";
import { decryptSecret } from "@/lib/twoFactorCrypto";

const JWT_SECRET = process.env.TWO_FACTOR_JWT_SECRET || "";

interface StudentRecord {
  roll_no?: string;
  name?: string;
  [key: string]: unknown;
}

interface StudentCredentialRow {
  student_id: string;
  username: string;
  two_factor_secret: string | null;
  two_factor_enabled: boolean;
  students?: StudentRecord | StudentRecord[] | null;
}

export async function GET() {
  return NextResponse.json({
    status: "ok",
    message: "confirm-setup route is online and active!",
    timestamp: new Date().toISOString(),
  });
}

export async function POST(req: Request) {
  try {
    if (!supabase) {
      return NextResponse.json(
        { error: "Database connection is not initialized. Please verify your Supabase configuration." },
        { status: 500 }
      );
    }

    const rawBody = (await req.json().catch(() => null)) as { username?: string; code?: string | number } | null;

    if (!rawBody) {
      return NextResponse.json({ error: "Missing JSON body" }, { status: 400 });
    }

    const { username, code } = rawBody;

    if (!username || !code || code.toString().trim().length !== 6) {
      return NextResponse.json(
        { error: "A valid username and 6-digit code are required." },
        { status: 400 }
      );
    }

    const cleanUsername = username.trim().toLowerCase();
    const cleanCode = code.toString().trim();

    // 1. Fetch credentials
    const { data: cred, error: credError } = await supabase
      .from("student_credentials")
      .select("student_id, username, two_factor_secret, two_factor_enabled, students(*)")
      .eq("username", cleanUsername)
      .maybeSingle();

    if (credError) {
      return NextResponse.json({ error: "Database error: " + credError.message }, { status: 500 });
    }

    if (!cred) {
      return NextResponse.json({ error: "Student credentials not found." }, { status: 404 });
    }

    const typedCred = cred as StudentCredentialRow;

    if (!typedCred.two_factor_secret) {
      return NextResponse.json(
        { error: "No setup in progress. Please log in again to generate QR code." },
        { status: 400 }
      );
    }

    const plainSecret = decryptSecret(typedCred.two_factor_secret);

    // 2. Verify OTP
    authenticator.options = { window: 1 };
    const isValid = authenticator.verify({ token: cleanCode, secret: plainSecret });

    if (!isValid) {
      return NextResponse.json(
        { error: "Incorrect 6-digit code. Check your Google Authenticator time/app." },
        { status: 400 }
      );
    }

    // 3. Activate 2FA in Database
    const currentStep = Math.floor(Date.now() / 30000);

    const { error: updateErr } = await supabase
      .from("student_credentials")
      .update({
        two_factor_enabled: true,
        last_used_totp_step: currentStep,
        last_login: new Date().toISOString(),
      })
      .eq("username", cleanUsername);

    if (updateErr) {
      return NextResponse.json({ error: "Failed to activate 2FA: " + updateErr.message }, { status: 500 });
    }

    // 4. Issue Trust Token (2 minutes)
    const userAgent = req.headers.get("user-agent") || "";
    const uaHash = crypto.createHash("sha256").update(userAgent).digest("hex");

    const deviceTrustToken = jwt.sign(
      { username: cleanUsername, uaHash },
      JWT_SECRET,
      { expiresIn: "2m" }
    );

    const response = NextResponse.json({
      success: true,
      student: typedCred.students,
    });

    const studentInfo = Array.isArray(typedCred.students) ? typedCred.students[0] : typedCred.students;

    response.cookies.set(
      "student_session",
      JSON.stringify({
        id: typedCred.student_id,
        rollNo: studentInfo?.roll_no || typedCred.username,
        name: studentInfo?.name,
      }),
      {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 60 * 60 * 24 * 7,
        path: "/",
      }
    );

    response.cookies.set("device_2fa_trust", deviceTrustToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 2 * 60,
      path: "/",
    });

    return response;
  } catch (err: unknown) {
    const errorObj = err as Error;
    return NextResponse.json(
      { error: "Server Exception: " + (errorObj.message || "Unknown error") },
      { status: 500 }
    );
  }
}