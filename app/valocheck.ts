import { validWishlist, type Catalog } from "./catalog";

export type Offer = {
  name: string;
  vp?: number;
  base?: number;
  discount?: number;
};
export type Panel = { items: Offer[]; at: number; title?: string };
export type Shop = {
  daily?: Panel;
  night?: Panel;
  bundle?: Panel;
  warning?: string;
};
type Source = {
  user: string;
  label: string;
  channel?: string;
  webhook?: string;
  account?: string;
  daily?: string;
  night?: string;
  bundle?: string;
};
type Message = {
  timestamp: string;
  webhook_id: string;
  channel_id: string;
  embeds: { title?: string; description?: string }[];
};
const day = 86400000;
const isToday = (at: number, now: number) =>
  Math.floor(at / day) === Math.floor(now / day);
const positive = (value: string) =>
  Number.isSafeInteger(Number(value)) ? Number(value) || undefined : undefined;
function readItems(text: string, night: boolean) {
  const pattern = night
    ? /^\*\*(\d+)\. (.+?)\*\*\r?\n~~(?:(\d+) VP|N\/A)~~ → \*\*(?:(\d+) VP|N\/A)\*\*(?: \(-([0-9]{1,2})%\))?$/gm
    : /^\*\*(\d+)\. (.+?)\*\*(?: \(.*?\))? — (?:(\d+) VP|N\/A)$/gm;
  const items = Array.from(text.matchAll(pattern), (m) =>
    night
      ? {
          name: m[2],
          vp: positive(m[4]),
          base: positive(m[3]),
          discount: positive(m[5]),
        }
      : { name: m[2], vp: positive(m[3]) },
  );
  return items;
}
function validPanel(items: Offer[], kind: string) {
  return (
    items.length > 0 &&
    items.length <= (kind === "daily" ? 4 : kind === "night" ? 6 : 50) &&
    validWishlist(items.map((item) => item.name))
  );
}
export function parseMessages(
  messages: Message[],
  source: Source,
  now: number,
) {
  const result: Shop = {};
  for (const msg of messages) {
    if (
      !source.webhook ||
      msg.webhook_id !== source.webhook ||
      msg.channel_id !== source.channel
    )
      continue;
    const at = Date.parse(msg.timestamp);
    if (!Number.isFinite(at) || at > now + 60000 || now - at >= 30 * day)
      continue;
    for (const e of msg.embeds || []) {
      const kind =
        e.title === "🎮 Daily Shop - " + source.account
          ? "daily"
          : e.title === "🌙 Night Market - " + source.account
            ? "night"
            : null;
      if (
        !kind ||
        !e.description ||
        (kind === "daily" && !isToday(at, now)) ||
        (result[kind]?.at ?? 0) >= at
      )
        continue;
      const items = readItems(e.description, kind === "night");
      const count = e.description.match(
        /^(\d+) (?:discounted skins|skins available today)/m,
      );
      if (count && Number(count[1]) === items.length && validPanel(items, kind))
        result[kind] = { items, at };
    }
  }
  return result;
}
async function snapshot(
  link: string,
  kind: "daily" | "night" | "bundle",
  now: number,
): Promise<Panel> {
  const id = /^https:\/\/valocheck\.vercel\.app\/s\/([\w-]{4,16})\/?$/.exec(
    link,
  )?.[1];
  const api = process.env.VALOCHECK_API_ORIGIN || "";
  if (!id || !/^https:\/\/[a-z0-9.-]+$/i.test(api))
    throw Error("Invalid share settings");
  const res = await fetch(api + "/api/share/s/" + id, {
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
    headers: { Accept: "application/json" },
  });
  if (!res.ok || !res.headers.get("content-type")?.includes("application/json"))
    throw Error("Share unavailable");
  const data = await res.json();
  const at = Date.parse(data.createdAt);
  if (
    data.shortId !== id ||
    data.variant !== (kind === "night" ? "night-market" : kind) ||
    !validWishlist(data.itemNames) ||
    data.itemCount !== data.itemNames.length ||
    !Number.isFinite(at) ||
    at > now + 60000 ||
    now - at >= 30 * day ||
    (kind === "daily" && !isToday(at, now))
  )
    throw Error("Invalid share");
  const items = data.itemNames.map((name: string) => ({ name }));
  if (!validPanel(items, kind)) throw Error("Invalid items");
  return {
    at,
    items,
    title: typeof data.title === "string" ? data.title.slice(0, 90) : "",
  };
}
export async function loadShop(
  user: string,
  label: string,
  guild: string,
  discord: (path: string) => Promise<any>,
  now = Date.now(),
): Promise<Shop | undefined> {
  const raw = process.env.VALOCHECK_SOURCES;
  if (!raw) return undefined;
  let source: Source | undefined;
  try {
    const sources: Source[] = JSON.parse(raw);
    source = sources.find((s) => s.user === user && s.label === label);
  } catch {
    return { warning: "Cấu hình Valocheck không hợp lệ." };
  }
  if (!source) return { warning: "Hồ sơ này chưa có nguồn Valocheck." };
  const result: Shop = {};
  if (source.channel) {
    try {
      if (
        !/^\d{17,20}$/.test(source.channel) ||
        !/^\d{17,20}$/.test(source.webhook || "") ||
        !source.account
      )
        throw Error();
      const path = "/channels/" + source.channel;
      if ((await discord(path)).guild_id !== guild) throw Error();
      const messages = await discord(path + "/messages?limit=100");
      Object.assign(result, parseMessages(messages, source, now));
      if (!result.daily && !result.night)
        result.warning =
          "Chưa tìm thấy tin shop phù hợp. Kiểm tra quyền đọc nội dung và tên tài khoản.";
    } catch {
      result.warning =
        "Không đọc được kênh Valocheck. Kiểm tra ID và quyền của bot.";
    }
  }
  await Promise.all(
    (["daily", "night", "bundle"] as const).map(async (kind) => {
      const link = source[kind];
      if (!link || result[kind]) return;
      try {
        result[kind] = await snapshot(link, kind, now);
      } catch {
        result.warning = "Có link Valocheck hết hạn hoặc không đọc được.";
      }
    }),
  );
  return result;
}

export function shopMessage(
  shop: Shop,
  row: { daily: boolean; alerts: boolean; wishlist: string[]; label: string },
  catalog: Catalog,
  now: number,
) {
  const daily = shop.daily?.items || [];
  // A Night Market snapshot has no end time. Never announce yesterday's offers.
  const night =
    shop.night && isToday(shop.night.at, now) ? shop.night.items : [];
  const hits = [...daily, ...night].filter(
    (x) => row.alerts && row.wishlist.includes(x.name),
  );
  const items = Array.from(new Set([...(row.daily ? daily : []), ...hits]));
  if (!items.length) return null;
  return {
    content: "[VALOSTORE • Valocheck] " + row.label,
    allowed_mentions: { parse: [] },
    embeds: items.map((item) => {
      const url = catalog[item.name]?.icon;
      return {
        title: item.name,
        description: [
          night.includes(item) ? "Night Market" : "Daily Shop",
          item.vp ? item.vp + " VP" : "Chưa có giá",
          item.discount ? "−" + item.discount + "%" : "",
          hits.includes(item) ? "♥ Wishlist" : "",
        ]
          .filter(Boolean)
          .join(" · "),
        color: night.includes(item) ? 0x906aff : 0xff5266,
        ...(url ? { thumbnail: { url } } : {}),
      };
    }),
  };
}
