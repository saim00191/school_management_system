import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { supabase } from "@/lib/supabase";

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
  // Get IP cleanly (Localhost ::1 ko 127.0.0.1 kar dega)
  let rawIp = req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip") || "127.0.0.1";
  const ip_address = rawIp.includes("::1") ? "127.0.0.1 (Localhost)" : rawIp.split(',')[0].trim();
  
  const rawUA = req.headers.get("user-agent") || "";
  const device_info = parseDevice(rawUA);

  try {
    const { username, password } = await req.json();

    if (!username || !password) {
      return NextResponse.json({ error: "Username and password are required." }, { status: 400 });
    }

    const cleanUsername = username.trim().toLowerCase();

    const { data: admin, error: dbError } = await supabase
      .from("admin_credentials")
      .select("id, username, password_hash, two_factor_enabled")
      .eq("username", cleanUsername)
      .maybeSingle();

    if (dbError || !admin) {
      await supabase.from("login_history").insert([{
        username: cleanUsername,
        ip_address,
        location: "Pakistan (Local)",
        device_info,
        status: "User Not Found"
      }]);

      return NextResponse.json({ error: "Invalid credentials." }, { status: 401 });
    }

    const isPasswordValid = await bcrypt.compare(password, admin.password_hash);

    if (!isPasswordValid) {
      await supabase.from("login_history").insert([{
        username: cleanUsername,
        ip_address,
        location: "Pakistan (Local)",
        device_info,
        status: "Wrong Password"
      }]);

      return NextResponse.json({ error: "Invalid credentials." }, { status: 401 });
    }

    return NextResponse.json({
      success: true,
      requiresSetup: !admin.two_factor_enabled,
    });

  } catch (err: unknown) {
    return NextResponse.json({ error: "Internal Server Error: " + (err as Error).message }, { status: 500 });
  }
}