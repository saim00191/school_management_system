import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import jwt, { JwtPayload } from "jsonwebtoken";
import crypto from "crypto";
import { supabase } from "@/lib/supabase";
import { decryptPassword } from "@/lib/twoFactorCrypto";

const JWT_SECRET = process.env.TWO_FACTOR_JWT_SECRET || "default_jwt_secret_change_in_env";

interface TeacherCredentialsRow {
  id: string;
  teacher_id: string;
  username: string;
  password_hash: string | null;
  encrypted_password: string | null;
  two_factor_enabled: boolean;
}

interface TeacherProfileRow {
  id: string;
  full_name?: string;
  emp_code?: string;
  [key: string]: unknown;
}

interface TrustJwtPayload extends JwtPayload {
  username: string;
  uaHash: string;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { username?: string; password?: string };
    const { username, password } = body || {};

    if (!username || !password) {
      console.warn("[teacher-login] Missing username or password in payload.");
      return NextResponse.json(
        { error: "Username and password are required." },
        { status: 400 }
      );
    }

    const cleanInput = username.trim().toLowerCase();
    const cleanPassword = password.trim();

    // 1. Fetch Teacher Credentials by username
    let cred: TeacherCredentialsRow | null = null;
    const { data: credData, error: credErr } = await supabase
      .from("teacher_credentials")
      .select("id, teacher_id, username, password_hash, encrypted_password, two_factor_enabled")
      .ilike("username", cleanInput)
      .maybeSingle();

    cred = credData as TeacherCredentialsRow | null;

    // Agar direct username match na ho, to check karein kya yeh teachers table ka emp_code hai
    if (!cred) {
      const { data: matchedTeacher, error: teacherLookupErr } = await supabase
        .from("teachers")
        .select("id, emp_code")
        .ilike("emp_code", cleanInput)
        .maybeSingle();

      if (teacherLookupErr) {
        console.error("[teacher-login] Error looking up teacher by emp_code:", teacherLookupErr);
      }

      if (matchedTeacher) {
        const { data: teacherCred, error: credByTeacherErr } = await supabase
          .from("teacher_credentials")
          .select("id, teacher_id, username, password_hash, encrypted_password, two_factor_enabled")
          .eq("teacher_id", matchedTeacher.id)
          .maybeSingle();

        if (credByTeacherErr) {
          console.error("[teacher-login] Error fetching credentials by teacher_id:", credByTeacherErr);
        }
        cred = teacherCred as TeacherCredentialsRow | null;
      }
    }

    if (credErr) {
      console.error("[teacher-login] Database error during credential lookup:", credErr);
      return NextResponse.json(
        { error: "Database error during lookup.", details: credErr.message },
        { status: 500 }
      );
    }

    if (!cred) {
      console.warn(`[teacher-login] Faculty account not found for: "${cleanInput}"`);
      return NextResponse.json(
        { error: `Invalid credentials. Faculty account "${cleanInput}" not found.` },
        { status: 401 }
      );
    }

    // 2. Password Match (Encrypted check first, then bcrypt fallback)
    let isPasswordValid = false;

    if (cred.encrypted_password) {
      try {
        const plainPassword = decryptPassword(cred.encrypted_password);
        isPasswordValid = plainPassword === cleanPassword;
      } catch (decErr: unknown) {
        const errorObj = decErr as Error;
        console.error("[teacher-login] Failed to decrypt password, falling back to bcrypt:", errorObj.message);
      }
    }

    // Bcrypt fallback check agar plain password match na hua ho ya encrypted_password null ho
    if (!isPasswordValid && cred.password_hash) {
      try {
        isPasswordValid = await bcrypt.compare(cleanPassword, cred.password_hash);
      } catch (bcryptErr: unknown) {
        console.error("[teacher-login] Bcrypt comparison error:", bcryptErr);
      }
    }

    if (!isPasswordValid) {
      console.warn(`[teacher-login] Password mismatch for faculty user "${cred.username}"`);
      return NextResponse.json(
        { error: "Invalid password for this faculty account." },
        { status: 401 }
      );
    }

    // 3. Fetch linked teacher profile details
    const { data: teacherProfile, error: profileErr } = await supabase
      .from("teachers")
      .select("*")
      .eq("id", cred.teacher_id)
      .maybeSingle();

    if (profileErr) {
      console.warn("[teacher-login] Profile fetch notice:", profileErr.message);
    }

    const typedProfile = teacherProfile as TeacherProfileRow | null;

    // CASE A: First-time user / 2FA Not Enabled -> Direct to Authenticator QR setup
    if (!cred.two_factor_enabled) {
      return NextResponse.json({
        requiresSetup: true,
        username: cred.username,
        teacher: typedProfile || { id: cred.teacher_id, username: cred.username },
      });
    }

    // 4. Device Trust Check (2-Minute Grace Window)
    const cookieHeader = req.headers.get("cookie") || "";
    const trustToken = cookieHeader
      .split("; ")
      .find((c) => c.startsWith("teacher_2fa_trust="))
      ?.split("=")[1];

    const userAgent = req.headers.get("user-agent") || "";
    const uaHash = crypto.createHash("sha256").update(userAgent).digest("hex");

    let isDeviceTrusted = false;
    if (trustToken) {
      try {
        const decoded = jwt.verify(trustToken, JWT_SECRET) as TrustJwtPayload;
        if (decoded.username === cred.username && decoded.uaHash === uaHash) {
          isDeviceTrusted = true;
        }
      } catch {
        isDeviceTrusted = false;
      }
    }

    // CASE B: 2FA Active & Trust Window Expired -> Prompt 6-digit TOTP
    if (!isDeviceTrusted) {
      const tempToken = jwt.sign(
        { username: cred.username, type: "teacher_2fa_pending" },
        JWT_SECRET,
        { expiresIn: "5m" }
      );

      return NextResponse.json({
        requires2FA: true,
        tempToken,
        teacher: typedProfile || { id: cred.teacher_id, username: cred.username },
      });
    }

    // CASE C: Trusted Device -> Set 7-day Session Cookie & Direct to Dashboard
    const response = NextResponse.json({
      success: true,
      teacher: typedProfile || { id: cred.teacher_id, username: cred.username },
    });

    response.cookies.set(
      "teacher_session",
      JSON.stringify({
        id: cred.teacher_id,
        username: cred.username,
        name: typedProfile?.full_name || cred.username,
        empCode: typedProfile?.emp_code || cred.username,
      }),
      {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 60 * 60 * 24 * 7,
        path: "/",
      }
    );

    return response;
  } catch (err: unknown) {
    const errorObj = err as Error;
    console.error("[teacher-login] Unhandled Server Exception:", errorObj);
    return NextResponse.json(
      { error: "Internal server error: " + (errorObj.message || "Unknown error") },
      { status: 500 }
    );
  }
}