import { validWishlist } from "../../../catalog";
import { NextRequest, NextResponse } from "next/server";
import {
  profileShop,
  flags,
  login,
  exchange,
  origin,
  ready,
  sql,
  guild,
  viewer,
} from "../../../group";

type Context = { params: Promise<{ action: string }> };
function reply(status: number) {
  return new Response(null, { status });
}
export async function GET(req: NextRequest, ctx: Context) {
  if (!ready) return reply(503);
  const { action } = await ctx.params;
  if (action === "login") {
    const { url, state } = login();
    const res = NextResponse.redirect(url);
    res.cookies.set("__Host-state", state, { ...flags, maxAge: 600 });
    return res;
  }
  if (action !== "callback") return reply(404);
  const q = req.nextUrl.searchParams,
    code = q.get("code");
  if (
    !code ||
    !q.get("state") ||
    q.get("state") !== req.cookies.get("__Host-state")?.value
  )
    return NextResponse.redirect(origin + "/?error=oauth");
  try {
    const session = await exchange(code);
    const res = NextResponse.redirect(
      origin + (session ? "/" : "/?error=member"),
    );
    res.cookies.set("__Host-state", "", { ...flags, maxAge: 0 });
    if (session)
      res.cookies.set("__Host-valor", session, { ...flags, maxAge: 86400 });
    return res;
  } catch {
    return NextResponse.redirect(origin + "/?error=oauth");
  }
}
export async function POST(req: NextRequest, ctx: Context) {
  if (!ready || !sql || req.headers.get("origin") !== origin) return reply(403);
  const { action } = await ctx.params;
  if (action === "logout") {
    const res = NextResponse.redirect(origin, 303);
    res.cookies.set("__Host-valor", "", { ...flags, maxAge: 0 });
    return res;
  }
  const id = await viewer();
  if (!id) return reply(403);
  const body = await req.json().catch(() => null);
  const label = body?.label;
  if (
    typeof label !== "string" ||
    !label.trim() ||
    label !== label.trim() ||
    label.length > 45 ||
    /[\x00-\x1f]/.test(label)
  )
    return reply(400);
  if (action === "shop") {
    const rows =
      await sql`select 1 from valo_profiles where guild=${guild} and member_id=${id} and label=${label}`;
    if (!rows.length) return reply(404);
    return Response.json((await profileShop(id, label)) ?? null, {
      headers: { "Cache-Control": "private, no-store" },
    });
  }
  if (action === "add") {
    const rows =
      await sql`insert into valo_profiles(guild,member_id,label) values(${guild},${id},${label}) on conflict do nothing returning label`;
    return reply(rows.length ? 204 : 409);
  }
  if (action === "remove") {
    await sql`delete from valo_profiles where guild=${guild} and member_id=${id} and label=${label}`;
    return reply(204);
  }
  if (action !== "save") return reply(404);
  const { daily, alerts, wishlist } = body;
  if (
    typeof daily !== "boolean" ||
    typeof alerts !== "boolean" ||
    !validWishlist(wishlist)
  )
    return reply(400);
  const rows =
    await sql`update valo_profiles set wishlist=${wishlist},daily=${daily},alerts=${alerts} where guild=${guild} and member_id=${id} and label=${label} returning label`;
  return reply(rows.length ? 204 : 404);
}
