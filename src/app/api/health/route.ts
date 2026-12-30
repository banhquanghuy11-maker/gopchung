import { createClient } from "@supabase/supabase-js";
import { connection, NextResponse } from "next/server";

export async function GET() {
  // Đảm bảo route luôn chạy động mỗi request (thay cho `dynamic = 'force-dynamic'` trên Next.js 16 cacheComponents)
  await connection();

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = (
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  )?.trim();

  if (!url || !key) {
    return NextResponse.json(
      {
        status: "error",
        message: "Missing Supabase environment variables.",
      },
      {
        status: 500,
        headers: { "Cache-Control": "no-store" },
      }
    );
  }

  try {
    const supabase = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const { error, status } = await supabase
      .from("goals")
      .select("id", { count: "exact", head: true });

    if (error) {
      // Với HEAD request, PostgREST ẩn body lỗi 401/403 (thường do anon không có quyền SELECT bảng goals).
      // Kiểm tra lại bằng limit(1): nếu Postgres trả về mã 42501 (permission denied) thì DB vẫn sống & đã kết nối.
      if (status === 401 || status === 403) {
        const probe = await supabase.from("goals").select("id").limit(1);
        if (!probe.error || probe.error.code === "42501") {
          return NextResponse.json(
            {
              status: "ok",
              database: "connected",
              timestamp: new Date().toISOString(),
            },
            {
              status: 200,
              headers: { "Cache-Control": "no-store" },
            }
          );
        }
        return NextResponse.json(
          {
            status: "error",
            message:
              probe.error.message ||
              `Database health check failed (HTTP ${probe.status})`,
          },
          {
            status: 500,
            headers: { "Cache-Control": "no-store" },
          }
        );
      }

      return NextResponse.json(
        {
          status: "error",
          message:
            error.message || `Database health check failed (HTTP ${status})`,
        },
        {
          status: 500,
          headers: { "Cache-Control": "no-store" },
        }
      );
    }

    return NextResponse.json(
      {
        status: "ok",
        database: "connected",
        timestamp: new Date().toISOString(),
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (err) {
    return NextResponse.json(
      {
        status: "error",
        message: err instanceof Error ? err.message : "Unknown database error",
      },
      {
        status: 500,
        headers: { "Cache-Control": "no-store" },
      }
    );
  }
}
