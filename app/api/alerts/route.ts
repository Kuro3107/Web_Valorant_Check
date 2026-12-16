import { validWishlist, embeds, loadCatalog, demo } from "../../catalog";
import { group, notify } from "../../group";
import postgres from "postgres";
import { offers, matches } from "../../shop";
const { DATABASE_URL, DISCORD_WEBHOOK_URL, CRON_SECRET, OWNER_KEY } =
  process.env;
const db = DATABASE_URL
  ? postgres(DATABASE_URL, { prepare: false, max: 1, connect_timeout: 5 })
  : null;
const reply = (status: number) => new Response(null, { status });
export async function PUT(req: Request) {
  if (group) return reply(403);
  if (!OWNER_KEY || !db || !CRON_SECRET || !DISCORD_WEBHOOK_URL)
    return reply(503);
  if (req.headers.get("authorization") !== "Bearer " + OWNER_KEY)
    return reply(403);
  const list = await req.json().catch(() => null);
  if (!validWishlist(list)) return reply(400);
  await db`insert into valo_alerts(id, wishlist) values(1,${list}) on conflict(id) do update set wishlist=excluded.wishlist`;
  return reply(204);
}
export async function GET(req: Request) {
  if (group)
    return CRON_SECRET &&
      req.headers.get("authorization") === "Bearer " + CRON_SECRET
      ? notify()
      : reply(403);
  if (!CRON_SECRET || !db || !DISCORD_WEBHOOK_URL) return reply(503);
  if (req.headers.get("authorization") !== "Bearer " + CRON_SECRET)
    return reply(403);
  if (
    !/^https:\/\/discord\.com\/api\/webhooks\/\d+\/[\w-]+$/.test(
      DISCORD_WEBHOOK_URL,
    )
  )
    return reply(503);
  const catalog = await loadCatalog().catch(() => demo);
  return db.begin(async (sql) => {
    const [row] = await sql`select * from valo_alerts where id=1 for update`;
    const now = Date.now(),
      { day } = offers(now);
    if (!row || row.sent_day === day) return reply(204);
    const items = matches(now, row.wishlist);
    if (!items.length) return reply(204);
    const result = await fetch(DISCORD_WEBHOOK_URL!, {
      method: "POST",
      redirect: "error",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content:
          "[VALOSTORE • DEMO] Skin yêu thích hôm nay — " + items.join(", "),
        embeds: embeds(now, items, catalog),
        allowed_mentions: { parse: [] },
      }),
      signal: AbortSignal.timeout(8000),
    }).catch(() => null);
    if (!result?.ok) return reply(502);
    await sql`update valo_alerts set sent_day=${day} where id=1`;
    return reply(204);
  });
}
