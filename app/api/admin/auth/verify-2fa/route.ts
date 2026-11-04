import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { authenticator } from "otplib";
import { createClient } from "@supabase/supabase-js";
import { decryptSecret } from "@/lib/twoFactorCrypto";

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || "",
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "", 
  {
    auth: {
      persistSession: false,
    }
  }
);

function parseDevice(userAgent: string): string {
  if (!userAgent) return "Unknown Device";
  let browser = "Browser";
  let os = "Device";

  if (userAgent.includes("Firefox")) browser = "Firefox";
  else if (userAgent.includes("Edg")) browser = "Edge";
  else if (userAgent.includes("Chrome")) browser = "Chrome";
  else if (userAgent.includes("Safari")) browser = "Safari";

  if (userAgent.includes("iPhone")) os = "iPhone";
  else if (userAgent.includes("iPad")) os = "iPad";
  else if (userAgent.includes("Android")) {
    const match = userAgent.match(/\b(Pixel \d+|SM-[A-Z0-9]+|Moto\s[A-Z0-9]+)\b/i);
    os = match ? match[1] : "Android Device";
  } else if (userAgent.includes("Windows")) os = "Windows PC";
  else if (userAgent.includes("Macintosh")) os = "Mac";
  else if (userAgent.includes("Linux")) os = "Linux PC";

  return `${browser} (${os})`;
}

export async function POST(req: Request) {
  let rawIp = req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip") || "127.0.0.1";
  const ip_address = rawIp.includes("::1") ? "127.0.0.1 (Localhost)" : rawIp.split(',')[0].trim();
  
  const rawUA = req.headers.get("user-agent") || "";
  const device_info = parseDevice(rawUA);

  try {
    const body = await req.json();
    const { username, token, isSetupPhase } = body;

    if (!username || !token) {
      return NextResponse.json({ error: "Username and token are required." }, { status: 400 });
    }

    const cleanUsername = username.trim();
    const cleanToken = token.toString().trim();

    // 1. Fetch Admin from Supabase Using Admin Client
    const { data: admin, error: dbError } = await supabaseAdmin
      .from("admin_credentials")
      .select("id, username, two_factor_secret, last_used_totp_step, two_factor_enabled")
      .ilike("username", cleanUsername)
      .maybeSingle();

    if (dbError) {
      console.error("[2FA DB ERROR]:", dbError);
      return NextResponse.json({ error: "Database error occurred." }, { status: 500 });
    }

    if (!admin || !admin.two_factor_secret) {
      console.error(`[2FA ERROR] User missing or no secret: ${cleanUsername}`);
      return NextResponse.json({ error: "Admin record or 2FA secret not found." }, { status: 404 });
    }

    // 2. Decrypt the secret from database format (iv:authTag:ciphertext)
    let plainSecret = "";
    try {
      plainSecret = decryptSecret(admin.two_factor_secret);
    } catch (err) {
      console.error("[2FA DECRYPT SECRET ERROR]:", err);
      return NextResponse.json(
        { error: "Failed to decrypt security configuration. Please reset 2FA." },
        { status: 500 }
      );
    }

    if (typeof plainSecret === "object" && plainSecret !== null) {
      plainSecret = (plainSecret as any).base32 || (plainSecret as any).ascii;
    }

    // 3. Otplib Verification
    authenticator.options = { window: 1 };
    const currentStep = Math.floor(Date.now() / 30000);
    const isValid = authenticator.verify({ token: cleanToken, secret: plainSecret });

    if (!isValid) {
      await supabaseAdmin.from("login_history").insert([{
        username: admin.username,
        ip_address,
        location: "Pakistan (Local)",
        device_info,
        status: "Invalid 2FA Code"
      }]);

      return NextResponse.json({ error: "Invalid Authenticator Code" }, { status: 400 });
    }

    // 4. Replay Prevention
    if (admin.last_used_totp_step && admin.last_used_totp_step >= currentStep) {
      return NextResponse.json(
        { error: "This code has already been used. Please wait for the next 30-second code." },
        { status: 400 }
      );
    }

    // 5. Update Database
    const updateData: any = {
      last_used_totp_step: currentStep,
    };

    if (isSetupPhase) {
      updateData.two_factor_enabled = true;
    }

    await supabaseAdmin
      .from("admin_credentials")
      .update(updateData)
      .eq("id", admin.id);

    // 6. Success Login History
    await supabaseAdmin.from("login_history").insert([{
      username: admin.username,
      ip_address,
      location: "Pakistan (Local)",
      device_info,
      status: "Success"
    }]);

    // 7. Set Admin Cookie
    const cookieStore = await cookies();
    cookieStore.set("admin_token", `session_${admin.id}_${Date.now()}`, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24, // 1 Day
    });

    return NextResponse.json({ success: true }, { status: 200 });

  } catch (err: unknown) {
    const errorObj = err as Error;
    console.error("[2FA Server Error]:", errorObj);
    return NextResponse.json({ error: "Internal Server Error: " + (errorObj.message || "Unknown error") }, { status: 500 });
  }
}