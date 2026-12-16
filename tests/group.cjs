// Run with TEST_DATABASE_URL set to a disposable local PostgreSQL database.
const assert = require("node:assert/strict"),
  ts = require("typescript"),
  fs = require("node:fs");
const url = new URL(process.env.TEST_DATABASE_URL);
assert(["localhost", "127.0.0.1"].includes(url.hostname));
const guild = String(Date.now()) + "12345",
  a = "111111111111111111",
  b = "222222222222222222";
Object.assign(process.env, {
  GROUP_MODE: "true",
  DATABASE_URL: url.href,
  DISCORD_GUILD_ID: guild,
  DISCORD_CLIENT_ID: a,
  DISCORD_CLIENT_SECRET: "mock",
  DISCORD_BOT_TOKEN: "mock",
  SESSION_SECRET: "x".repeat(64),
  APP_ORIGIN: "https://example.test",
});
require.extensions[".ts"] = (m, p) =>
  m._compile(
    ts.transpile(fs.readFileSync(p, "utf8"), {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      esModuleInterop: true,
    }),
    p,
  );
let user = a,
  session = "",
  messages = [];
const allowed = new Set([a, b]);
require.cache[require.resolve("next/headers")] = {
  exports: { cookies: async () => ({ get: () => ({ value: session }) }) },
};
global.fetch = async (path, opts) => {
  if (path.includes("valorant-api.com/v1/weapons"))
    return Response.json({
      data: [
        {
          displayName: "Vandal",
          skins: require("../app/shop.ts").skins.map((displayName) => ({
            displayName,
            levels: [
              { displayIcon: "https://media.valorant-api.com/test.png" },
            ],
          })),
        },
      ],
    });
  if (path.endsWith("/oauth2/token"))
    return Response.json({ access_token: "test" });
  if (path.endsWith("/users/@me")) return Response.json({ id: user });
  const id = path.split("/").pop();
  if (path.includes("/members/"))
    return allowed.has(id)
      ? Response.json({ user: { id } })
      : new Response(null, { status: 404 });
  if (path.endsWith("/channels"))
    return Response.json({ id: JSON.parse(opts.body).recipient_id });
  assert(path.endsWith("/messages"));
  const { embeds } = JSON.parse(opts.body);
  assert(embeds.length > 0 && embeds.length <= 10);
  assert(
    embeds.every(
      (e) =>
        e.thumbnail.url.endsWith("test.png") && e.description.includes("VP"),
    ),
  );
  messages.push([path, JSON.parse(opts.body).content]);
  return Response.json({});
};
const { sql, exchange, notify, viewer, origin } = require("../app/group.ts");
const { POST } = require("../app/api/discord/[action]/route.ts");
const { offers } = require("../app/shop.ts");
const now = Date.now();
async function post(action, data) {
  return (
    await POST(
      new Request(origin, {
        method: "POST",
        headers: { origin },
        body: JSON.stringify(data),
      }),
      { params: { action } },
    )
  ).status;
}
async function run() {
  await sql.unsafe(fs.readFileSync("schema.sql", "utf8"));
  const { embeds, demo } = require("../app/catalog.ts");
  assert(
    embeds(now, offers(now).night, demo).every(
      (e) => e.description.includes("%") && !e.thumbnail,
    ),
  );
  session = await exchange("mock");
  assert.equal(await viewer(), a);
  assert.equal(await post("add", { label: "one" }), 204);
  assert.equal(await post("add", { label: "two" }), 204);
  assert.equal(
    await post("save", {
      label: "one",
      daily: true,
      alerts: false,
      wishlist: ["Extra Vandal"],
    }),
    204,
  );
  assert.equal(
    await post("save", {
      label: "two",
      daily: false,
      alerts: true,
      wishlist: offers(now).daily,
    }),
    204,
  );
  user = b;
  session = await exchange("mock");
  assert.equal(
    await post("save", {
      label: "one",
      daily: false,
      alerts: false,
      wishlist: [],
    }),
    404,
  );
  assert.equal(await post("add", { label: "one" }), 204);
  assert.equal(
    await post("save", {
      label: "one",
      daily: true,
      alerts: true,
      wishlist: offers(now).daily,
    }),
    204,
  );
  await Promise.all([notify(now), notify(now)]);
  assert.equal(messages.length, 3);
  assert.equal(messages.filter(([path]) => path.includes(a)).length, 2);
  assert.equal(
    messages.filter(
      ([, m]) => m.includes("Daily Shop") && m.includes("Wishlist"),
    ).length,
    1,
  );
  allowed.delete(b);
  assert.equal(await viewer(), null);
  assert.equal(await post("remove", { label: "one" }), 403);
  await notify(now + 86400000);
  assert.equal(messages.filter(([path]) => path.includes(b)).length, 1);
  console.log(
    "Group isolation, membership, notification preferences and deduplication passed",
  );
}
run().finally(async () => {
  try {
    await sql`delete from valo_profiles where guild=${guild}`;
  } finally {
    await sql.end();
  }
});
