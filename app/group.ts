import type { Profile } from "./store";
import { loadShop, shopMessage } from "./valocheck";
import { loadCatalog, demo, embeds } from "./catalog";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import postgres from "postgres";
import { matches, offers } from "./shop";

const {
  DATABASE_URL,
  DISCORD_CLIENT_ID,
  DISCORD_CLIENT_SECRET,
  DISCORD_BOT_TOKEN,
  DISCORD_GUILD_ID,
  SESSION_SECRET,
  APP_ORIGIN,
} = process.env;
export const group = process.env.GROUP_MODE === "true";
export const guild = DISCORD_GUILD_ID || "";
export const origin = APP_ORIGIN || "";
export const sql = DATABASE_URL
  ? postgres(DATABASE_URL, { prepare: false, max: 2, connect_timeout: 5 })
  : null;
const client = DISCORD_CLIENT_ID || "";
export const ready = !!(
  group &&
  sql &&
  DISCORD_BOT_TOKEN &&
  DISCORD_CLIENT_SECRET &&
  SESSION_SECRET &&
  SESSION_SECRET.length >= 32 &&
  /^https:\/\/[\w.-]+$/.test(origin) &&
  /^\d{17,20}$/.test(client) &&
  /^\d{17,20}$/.test(guild)
);
const base = "https://discord.com/api/v10";
export const flags = {
  secure: true,
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
};
const callback = origin + "/api/discord/callback";
export function login() {
  const state = randomBytes(32).toString("hex");
  return {
    state,
    url:
      "https://discord.com/oauth2/authorize?" +
      new URLSearchParams({
        client_id: client,
        scope: "identify",
        response_type: "code",
        redirect_uri: callback,
        state,
      }),
  };
}
async function discord(
  path: string,
  body?: object,
  authorization = "Bot " + DISCORD_BOT_TOKEN,
) {
  const r = await fetch(base + path, {
    cache: "no-store",
    redirect: "error",
    headers: {
      Authorization: authorization,
      "Content-Type": "application/json",
    },
    method: body ? "POST" : "GET",
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(5000),
  });
  if (path.startsWith("/guilds/") && r.status === 404) return null;
  if (!r.ok) throw new Error("Discord request failed: " + r.status);
  return r.json();
}
export async function member(id: string) {
  if (!ready || !/^\d{17,20}$/.test(id)) return false;
  const data = await discord("/guilds/" + guild + "/members/" + id);
  return data?.user?.id === id && !data.pending;
}
function sign(data: string) {
  return createHmac("sha256", SESSION_SECRET!)
    .update(guild + ":" + data)
    .digest("hex");
}
export async function exchange(code: string) {
  const response = await fetch(base + "/oauth2/token", {
    method: "POST",
    body: new URLSearchParams({
      client_id: client,
      client_secret: DISCORD_CLIENT_SECRET!,
      grant_type: "authorization_code",
      code,
      redirect_uri: callback,
    }),
    signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) throw new Error("OAuth failed");
  const token = await response.json();
  const { id } = await discord(
    "/users/@me",
    undefined,
    "Bearer " + token.access_token,
  );
  if (!(await member(id))) return null;
  const data = id + "." + (Date.now() + 86400000);
  return data + "." + sign(data);
}
export async function viewer() {
  if (!ready) return null;
  const session = (await cookies()).get("__Host-valor")?.value || "";
  const [id, expiry, signature] = session.split(".");
  if (
    !/^\d{13}$/.test(expiry) ||
    Number(expiry) <= Date.now() ||
    !/^[a-f0-9]{64}$/.test(signature) ||
    !timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(sign(id + "." + expiry)),
    )
  )
    return null;
  return (await member(id)) ? id : null;
}
export const profileShop = (id: string, label: string, now = Date.now()) =>
  loadShop(id, label, guild, discord, now);
export async function notify(now = Date.now()) {
  if (!ready || !sql) return new Response(null, { status: 503 });
  const { day, daily } = offers(now);
  const users =
    await sql`select distinct member_id from valo_profiles where guild=${guild} and (daily or alerts) and sent_day is distinct from ${day}`;
  const catalog = users.length ? await loadCatalog().catch(() => demo) : demo;
  let failed = 0,
    sent = 0;
  for (const { member_id: id } of users) {
    try {
      if (!(await member(id))) continue;
      const sources = new Map<
        string,
        Awaited<ReturnType<typeof profileShop>>
      >();
      if (process.env.VALOCHECK_SOURCES) {
        const profiles =
          await sql`select label from valo_profiles where guild=${guild} and member_id=${id} and (daily or alerts) and sent_day is distinct from ${day}`;
        for (const p of profiles)
          sources.set(p.label, await profileShop(id, p.label, now));
      }
      await sql.begin(async (tx) => {
        const rows = await tx<
          Profile[]
        >`select * from valo_profiles where guild=${guild} and member_id=${id} and (daily or alerts) and sent_day is distinct from ${day} order by label for update`;
        let channel: { id: string } | undefined;
        for (const row of rows) {
          const hits = matches(now, row.wishlist);
          const lines = [
            row.daily && "Daily Shop — " + daily.join(", "),
            row.alerts && hits.length > 0 && "Wishlist — " + hits.join(", "),
          ].filter(Boolean);
          const imported = process.env.VALOCHECK_SOURCES
            ? shopMessage(sources.get(row.label) ?? {}, row, catalog, now)
            : undefined;
          if (imported === null || (!imported && !lines.length)) continue;
          try {
            channel ??= await discord("/users/@me/channels", {
              recipient_id: id,
            });
            await discord(
              "/channels/" + channel!.id + "/messages",
              imported ?? {
                content: ["[VALOSTORE • DEMO] " + row.label, ...lines].join(
                  "\n",
                ),
                embeds: embeds(
                  now,
                  [...(row.daily ? daily : []), ...(row.alerts ? hits : [])],
                  catalog,
                ),
                allowed_mentions: { parse: [] },
              },
            );
          } catch {
            failed++;
            continue;
          }
          await tx`update valo_profiles set sent_day=${day} where guild=${guild} and member_id=${id} and label=${row.label}`;
          sent++;
        }
      });
    } catch {
      failed++;
    }
  }
  return Response.json({ sent, failed }, { status: failed ? 502 : 200 });
}
