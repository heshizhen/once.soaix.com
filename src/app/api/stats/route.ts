import { NextRequest, NextResponse } from "next/server";
import { getHashedIdentityFromRequest } from "@/lib/db/store";
import { getLiveStats, touchPresence } from "@/lib/stats/live";

export const dynamic = "force-dynamic";

// GET /api/stats —— 既是心跳（登记"我在线"），也返回最新统计
export async function GET(req: NextRequest) {
  try {
    // 没有匿名凭证的请求（爬虫、健康检查等）不计入在线人数
    if (req.cookies.get("once_anon_token")?.value) {
      const { tokenHash } = getHashedIdentityFromRequest(req);
      touchPresence(tokenHash);
    }
    const stats = await getLiveStats();
    return NextResponse.json(
      { ok: true, ...stats },
      { headers: { "Cache-Control": "no-store, private" } }
    );
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "INTERNAL_ERROR" },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
