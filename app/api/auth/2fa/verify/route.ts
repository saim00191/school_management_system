import { NextResponse } from "next/server";
import { authenticator } from "otplib";
import jwt, { JwtPayload } from "jsonwebtoken";
import crypto from "crypto";
import { supabase } from "@/lib/supabase";
import { decryptSecret } from "@/lib/twoFactorCrypto";

const JWT_SECRET = process.env.TWO_FACTOR_JWT_SECRET || "";

interface JwtChallengePayload extends JwtPayload {
  purpose: string;
  username: string;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { tempToken?: string; code?: string };
    const { tempToken, code } = body;

    if (!tempToken || !code || code.length !== 6) {
      return NextResponse.json(
        { error: "A valid 6-digit code is required." },
        { status: 400 }
      );
    }

    // 1. Verify Temporary JWT Challenge Token
    let decoded: JwtChallengePayload;
    try {
      const verified = jwt.verify(tempToken, JWT_SECRET);
      if (typeof verified === "string" || !("purpose" in verified) || verified.purpose !== "2FA_LOGIN_CHALLENGE") {
        throw new Error("Invalid challenge purpose");
      }
      decoded = verified as JwtChallengePayload;
    } catch {
      return NextResponse.json(
        { error: "Session expired. Please enter your password again." },
        { status: 401 }
      );
    }

    const cleanUsername = decoded.username;

    // 2. Fetch credentials record from database
    const { data: cred, error: credError } = await supabase
      .from("student_credentials")
      .select("student_id, username, two_factor_secret, last_used_totp_step, students(*)")
      .eq("username", cleanUsername)
      .maybeSingle();

    if (credError || !cred || !cred.two_factor_secret) {
      return NextResponse.json(
        { error: "Security profile not found. Please contact administration." },
        { status: 404 }
      );
    }

    // 3. Decrypt secret & verify code
    const plainSecret = decryptSecret(cred.two_factor_secret);
    authenticator.options = { window: 1 };
    const isValid = authenticator.verify({ token: code, secret: plainSecret });

    if (!isValid) {
      return NextResponse.json(
        { error: "Invalid code. Check Google Authenticator." },
        { status: 400 }
      );
    }

    // 4. Prevent Replay Attack
    const currentStep = Math.floor(Date.now() / 30000);
    if (cred.last_used_totp_step && cred.last_used_totp_step >= currentStep) {
      return NextResponse.json(
        { error: "Code already used. Wait for the next 30-second code." },
        { status: 400 }
      );
    }

    // Update step and timestamp
    await supabase
      .from("student_credentials")
      .update({
        last_used_totp_step: currentStep,
        last_login: new Date().toISOString(),
      })
      .eq("username", cleanUsername);

    // 5. Generate 30-minute device trust token (bound to browser)
    const userAgent = req.headers.get("user-agent") || "";
    const uaHash = crypto.createHash("sha256").update(userAgent).digest("hex");

    const deviceTrustToken = jwt.sign(
      { username: cleanUsername, uaHash },
      JWT_SECRET,
      { expiresIn: "30m" }
    );

    // 6. Response & Set Cookies
    const response = NextResponse.json({
      success: true,
      student: cred.students,
    });

    // Login session cookie (7 days)
    const studentData = cred.students as { roll_no?: string; name?: string } | null;
    response.cookies.set(
      "student_session",
      JSON.stringify({
        id: cred.student_id,
        rollNo: studentData?.roll_no || cred.username,
        name: studentData?.name,
      }),
      {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 60 * 60 * 24 * 7,
        path: "/",
      }
    );

    // 30-minute grace window cookie
    response.cookies.set("device_2fa_trust", deviceTrustToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 30 * 60,
      path: "/",
    });

    return response;
  } catch (err: unknown) {
    const errorObj = err as Error;
    console.error("2FA Verification Error:", errorObj.message);
    return NextResponse.json(
      { error: "Verification failed. Please try again." },
      { status: 500 }
    );
  }
}