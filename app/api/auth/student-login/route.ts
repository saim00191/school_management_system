import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { createClient } from "@supabase/supabase-js";
import { decryptPassword } from "@/lib/twoFactorCrypto"; // Password Decrypt karne ka helper

const JWT_SECRET = process.env.TWO_FACTOR_JWT_SECRET || "";

// MUST use Admin Key to bypass RLS
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || "",
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "", 
  {
    auth: {
      persistSession: false,
    }
  }
);

interface StudentRecord {
  roll_no?: string;
  name?: string;
  [key: string]: unknown;
}

interface StudentCredentialRow {
  student_id: string;
  username: string;
  password?: string;
  is_active: boolean;
  two_factor_enabled: boolean;
  students?: StudentRecord | StudentRecord[] | null;
}

interface JwtTrustPayload {
  username?: string;
  uaHash?: string;
  [key: string]: unknown;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as { username?: string; password?: string } | null;

    if (!body || !body.username || !body.password) {
      return NextResponse.json({ error: "Username and password are required" }, { status: 400 });
    }

    const cleanUsername = body.username.trim();
    const cleanPassword = body.password.trim();

    // 1. Sirf username ke zariye record uthayein (Password yahan query mein match nahi karenge)
    const { data: cred, error: credError } = await supabaseAdmin
      .from("student_credentials")
      .select("student_id, username, password, is_active, two_factor_enabled, students(*)")
      .ilike("username", cleanUsername)
      .maybeSingle();

    if (credError) {
       console.error("[SUPABASE ERROR]:", credError);
    }

    if (!cred) {
      return NextResponse.json(
        { error: "Invalid roll number/username." },
        { status: 401 }
      );
    }

    const typedCred = cred as StudentCredentialRow;

    // 2. PASSWORD VERIFICATION LOGIC (Decryption)
    let isPasswordCorrect = false;
    
    if (typedCred.password) {
      try {
        // Koshish karein decrypt karne ki
        const decryptedDbPassword = decryptPassword(typedCred.password);
        if (decryptedDbPassword === cleanPassword) {
          isPasswordCorrect = true;
        }
      } catch {
        // Agar decryption fail ho jaye, toh iska matlab yeh plain text mein save hai (Fallback)
        if (typedCred.password === cleanPassword) {
          isPasswordCorrect = true;
        }
      }
    }

    if (!isPasswordCorrect) {
      return NextResponse.json(
        { error: "Invalid password." },
        { status: 401 }
      );
    }

    // 3. User mil gaya aur password match ho gaya. Check for active status.
    if (!typedCred.is_active) {
      return NextResponse.json(
        { error: "Your student portal access is inactive. Please contact the school accounts office." },
        { status: 403 }
      );
    }

    const studentInfo = Array.isArray(typedCred.students) ? typedCred.students[0] : typedCred.students;

    // 4. CASE A: Agar student ne abhi tak Authenticator setup NAHI kiya
    if (!typedCred.two_factor_enabled) {
      return NextResponse.json({
        requiresSetup: true,
        username: typedCred.username,
        student: studentInfo,
      });
    }

    // 5. CASE B: Check 30-Minute Device Trust Cookie
    const cookieHeader = request.headers.get("cookie") || "";
    const cookies = Object.fromEntries(
      cookieHeader.split("; ").filter(Boolean).map((c) => {
        const [k, ...v] = c.split("=");
        return [k, decodeURIComponent(v.join("="))];
      })
    );

    const trustCookie = cookies["device_2fa_trust"];
    let isDeviceTrusted = false;

    if (trustCookie && JWT_SECRET) {
      try {
        const decoded = jwt.verify(trustCookie, JWT_SECRET) as JwtTrustPayload;
        const userAgent = request.headers.get("user-agent") || "";
        const currentUaHash = crypto.createHash("sha256").update(userAgent).digest("hex");

        if (decoded.username?.toLowerCase() === cleanUsername.toLowerCase() && decoded.uaHash === currentUaHash) {
          isDeviceTrusted = true;
        }
      } catch {
        isDeviceTrusted = false;
      }
    }

    if (isDeviceTrusted) {
      await supabaseAdmin
        .from("student_credentials")
        .update({ last_login: new Date().toISOString() })
        .eq("username", typedCred.username); 

      const response = NextResponse.json({ success: true, student: studentInfo });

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

      return response;
    }

    // 6. CASE C: Setup done hai magar 30 minutes guzar chuke hain -> 2FA Challenge token issue karein
    const tempToken = jwt.sign(
      {
        username: typedCred.username,
        student_id: typedCred.student_id,
        purpose: "2FA_LOGIN_CHALLENGE",
      },
      JWT_SECRET,
      { expiresIn: "5m" }
    );

    return NextResponse.json({
      requires2FA: true,
      tempToken,
      username: typedCred.username,
      student: studentInfo,
    });
  } catch (err: unknown) {
    const errorObj = err as Error;
    console.error("[SERVER ERROR]:", errorObj);
    return NextResponse.json({ error: errorObj.message || "Unknown server error" }, { status: 500 });
  }
}