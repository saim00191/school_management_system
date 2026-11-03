import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import speakeasy from "speakeasy";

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
    const match = userAgent.match(/\b(Pixel \d+|SM-[A-Z0-9]+)\b/i);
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
    const { username, token, isSetupPhase } = await req.json();
    const cleanUsername = username.trim().toLowerCase();

    const { data: admin, error } = await supabase
      .from("admin_credentials")
      .select("*")
      .eq("username", cleanUsername)
      .single();

    if (error || !admin) {
      return NextResponse.json({ error: "Admin not found" }, { status: 404 });
    }

    let verified = false;

    if (isSetupPhase) {
      verified = speakeasy.totp.verify({
        secret: admin.two_factor_secret,
        encoding: "base32",
        token: token,
        window: 1,
      });

      if (verified) {
        await supabase
          .from("admin_credentials")
          .update({ two_factor_enabled: true })
          .eq("id", admin.id);
      }
    } else {
      verified = speakeasy.totp.verify({
        secret: admin.two_factor_secret,
        encoding: "base32",
        token: token,
        window: 1,
      });
    }

    if (!verified) {
      await supabase.from("login_history").insert([{
        username: cleanUsername,
        ip_address,
        location: "Pakistan (Local)",
        device_info,
        status: "Invalid 2FA Code"
      }]);

      return NextResponse.json({ error: "Invalid Authenticator Code" }, { status: 400 });
    }

    await supabase.from("login_history").insert([{
      username: cleanUsername,
      ip_address,
      location: "Pakistan (Local)",
      device_info,
      status: "Success"
    }]);

    return NextResponse.json({ success: true });

  } catch (err: unknown) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}