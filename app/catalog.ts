import { skins, offers, price } from "./shop";
const tiers = new Map<string, string>([
  ["12683d76-48d7-84a3-4e09-6985794f0445", "Select"],
  ["0cebb8be-46d7-c12a-d306-e9907bfc5a25", "Deluxe"],
  ["60bca009-4182-7998-dee7-b8a2558dc369", "Premium"],
  ["e046854e-406c-37f4-6607-19a9ba8426fc", "Exclusive"],
  ["411e4a55-4e59-7757-41f0-86a53f101bb5", "Ultra"],
]);
type Skin = {
  displayName: string;
  contentTierUuid: string;
  displayIcon?: string;
  levels?: { displayIcon?: string }[];
};
type Weapon = { displayName: string; skins: Skin[] };
export type Item = { weapon: string; tier: string; icon: string };
export type Catalog = Record<string, Item>;
export const demo: Catalog = Object.fromEntries(
  skins.map((name) => [
    name,
    {
      weapon: name === "Oni Claw" ? "Melee" : name.split(" ").at(-1)!,
      tier: name.startsWith("Kuronami") ? "Exclusive" : "Premium",
      icon: "",
    },
  ]),
);
function validName(name: unknown): name is string {
  return (
    typeof name === "string" &&
    name.length > 0 &&
    name.length <= 150 &&
    name.trim() === name &&
    !/[\x00-\x1f]/.test(name) &&
    !(name in Object.prototype)
  );
}
export function validWishlist(list: unknown): list is string[] {
  return (
    Array.isArray(list) &&
    list.length <= 5000 &&
    list.every(validName) &&
    new Set(list).size === list.length
  );
}
export function parseCatalog(data: Weapon[]): Catalog {
  const entries: [string, Item][] = [];
  for (const weapon of data) {
    for (const skin of weapon.skins) {
      const name = skin.displayName;
      if (
        !validName(name) ||
        name.startsWith("Standard ") ||
        name.includes("Random Favorite")
      )
        continue;
      const url = skin.displayIcon || skin.levels?.[0]?.displayIcon || "";
      entries.push([
        name,
        {
          weapon: weapon.displayName,
          tier: tiers.get(skin.contentTierUuid) || "Khác",
          icon: url.startsWith("https://media.valorant-api.com/") ? url : "",
        },
      ]);
    }
  }
  if (!entries.length) throw new Error("Empty catalog");
  return Object.fromEntries(entries);
}
export async function loadCatalog() {
  const r = await fetch("https://valorant-api.com/v1/weapons?language=en-US", {
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw new Error("Catalog unavailable");
  return parseCatalog((await r.json()).data);
}
export const discounts = [32, 21, 44, 17, 28, 39];
export function embeds(now: number, names: string[], catalog: Catalog) {
  const { night } = offers(now);
  return [...new Set(names)].slice(0, 10).map((name) => {
    const discount = discounts[night.indexOf(name)] || 0;
    const cost = price(name);
    const url = catalog[name]?.icon;
    return {
      title: name,
      color: discount ? 0x906aff : 0xff5266,
      description: discount
        ? "Night Market · **" +
          Math.round(cost * (1 - discount / 100)) +
          " VP** · ~~" +
          cost +
          " VP~~ (−" +
          discount +
          "%)"
        : "Daily Shop · **" + cost + " VP**",
      ...(url ? { thumbnail: { url } } : {}),
      footer: { text: "VALOSTORE · Giá mô phỏng" },
    };
  });
}
