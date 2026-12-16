"use client";
import type { Shop } from "./valocheck";
import { useEffect, useState, useRef } from "react";
import { motion } from "framer-motion";
import {
  Heart,
  Clock3,
  Bell,
  Store,
  Moon,
  ChevronRight,
  X,
  Diamond,
} from "lucide-react";
import { Button } from "../components/ui/button";
import { offers, price, skins, matches } from "./shop";

import {
  demo,
  discounts,
  loadCatalog,
  validWishlist,
  type Catalog,
} from "./catalog";
const tabs = ["Cửa hàng", "Night Market", "Wishlist"];
const colors = ["#8974ff", "#ff597b", "#2bb9c9", "#e39745"];
type Asset = { displayName: string; displayIcon: string; levels?: Asset[] };
export type Profile = {
  label: string;
  wishlist: string[];
  daily: boolean;
  alerts: boolean;
};
async function post(action: string, data: Profile) {
  const res = await fetch("/api/discord/" + action, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  }).catch(() => null);
  if (!res?.ok)
    throw new Error(
      res?.status === 409
        ? "Tên đã tồn tại."
        : res?.status === 403
          ? "Hãy đăng nhập lại và kiểm tra tư cách thành viên."
          : "Không thể lưu. Hãy tải lại trang.",
    );
}
export function Profiles({
  initial,
  connected,
}: {
  initial: Profile[];
  connected: boolean;
}) {
  const [rows, set] = useState(initial),
    [label, choose] = useState(initial[0]?.label || ""),
    [error, warn] = useState(""),
    [busy, lock] = useState(false),
    [dirty, mark] = useState(false);
  const current = rows.find((r) => r.label === label);
  async function change(add: boolean) {
    if (dirty && !confirm("Bỏ thay đổi chưa lưu?")) return;
    const name = add
      ? prompt("Tên hồ sơ, ví dụ Kuro#3107 (không nhập mật khẩu)")?.trim()
      : label;
    if (!name || (!add && !confirm("Xóa hồ sơ và wishlist " + name + "?")))
      return;
    const row = { label: name, wishlist: [], alerts: false, daily: false };
    lock(true);
    try {
      await post(add ? "add" : "remove", row);
      const next = add ? [...rows, row] : rows.filter((r) => r.label !== name);
      set(next);
      choose(add ? name : next[0]?.label || "");
      warn("");
      mark(false);
    } catch (e) {
      warn((e as Error).message);
    } finally {
      lock(false);
    }
  }
  return (
    <>
      <nav className="py-3">
        <fieldset disabled={busy} className="flex gap-3 flex-wrap items-center">
          {current && (
            <select
              className="bg-slate-800 rounded p-2 max-w-52"
              aria-label="Hồ sơ"
              value={label}
              onChange={(e) => {
                if (!dirty || confirm("Bỏ thay đổi chưa lưu?")) {
                  choose(e.target.value);
                  mark(false);
                }
              }}
            >
              {rows.map((r) => (
                <option key={r.label}>{r.label}</option>
              ))}
            </select>
          )}
          <Button variant="outline" onClick={() => change(true)}>
            + Hồ sơ
          </Button>
          {current && <button onClick={() => change(false)}>Xóa hồ sơ</button>}
        </fieldset>
        <form method="post" action="/api/discord/logout">
          <button>Đăng xuất</button>
        </form>
      </nav>
      {error && <p role="alert">{error}</p>}
      {current ? (
        <StorePage
          key={label}
          profile={current}
          connected={connected}
          mark={mark}
          update={(r) =>
            set((old) => old.map((item) => (item.label === r.label ? r : item)))
          }
        />
      ) : (
        <main>
          <section>
            <h2>Tạo hồ sơ đầu tiên</h2>
            <p>
              Nhấn + Hồ sơ để đặt tên. Mỗi hồ sơ lưu wishlist và cài đặt riêng.
              Chưa kết nối Riot.
            </p>
          </section>
        </main>
      )}
    </>
  );
}
export default function StorePage({
  connected,
  profile,
  update,
  mark,
}: {
  connected?: boolean;
  profile?: Profile;
  update?: (r: Profile) => void;
  mark?: (dirty: boolean) => void;
}) {
  const [sendDaily, setDaily] = useState(profile?.daily ?? false),
    [sendHits, setHits] = useState(profile?.alerts ?? false),
    [pending, setPending] = useState(false);
  function changed() {
    mark?.(true);
    status("Có thay đổi chưa lưu. Mở Discord để lưu.");
  }

  const [tab, setTab] = useState(0),
    [time, tick] = useState(0),
    [list, save] = useState<string[]>(profile?.wishlist ?? []),
    [images, setImages] = useState<Record<string, string>>({}),
    [message, status] = useState(""),
    [query, search] = useState("");
  const [catalog, setCatalog] = useState<Catalog>(demo),
    [state, setState] = useState("loading"),
    [weapon, setWeapon] = useState(""),
    [tier, setTier] = useState(""),
    [limit, more] = useState(24);
  const names = Object.keys(catalog);
  const filtered = names.filter(
    (n) =>
      (!tier || catalog[n].tier === tier) &&
      (!weapon || catalog[n].weapon === weapon) &&
      n.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    tick(Date.now());
    const id = setInterval(() => tick(Date.now()), 1000);
    try {
      if (!profile) {
        const saved = JSON.parse(localStorage.valolist || "[]");
        if (validWishlist(saved)) save(saved);
      }
    } catch {}
    loadCatalog()
      .then((data) => {
        setCatalog({ ...demo, ...data });
        setState("ready");
      })
      .catch(() => setState("offline"));
    fetch("https://valorant-api.com/v1/bundles?language=en-US", {
      signal: AbortSignal.timeout(10000),
    })
      .then((r) => r.json())
      .then(({ data }: { data: Asset[] }) => {
        const oni = data.find((a) => a.displayName === "Oni");
        if (oni?.displayIcon?.startsWith("https://media.valorant-api.com/"))
          setImages({ Oni: oni.displayIcon });
      })
      .catch(() => {});
    return () => clearInterval(id);
  }, []);
  const [shop, receive] = useState<Shop>();
  const label = profile?.label;
  const day = Math.floor(time / 86400000);
  useEffect(() => {
    if (!connected || !label || !day) return;
    const controller = new AbortController();
    receive(undefined);
    fetch("/api/discord/shop", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ label }),
      signal: controller.signal,
    })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((data) => {
        if (!controller.signal.aborted) receive(data ?? {});
      })
      .catch(() => {
        if (!controller.signal.aborted)
          receive({ warning: "Không thể tải shop. Hãy tải lại trang." });
      });
    return () => controller.abort();
  }, [connected, label, day]);
  const dailyPanel =
    shop?.daily && Math.floor(shop.daily.at / 86400000) === day
      ? shop.daily
      : undefined;
  const daily = connected
    ? (dailyPanel?.items.map((x) => x.name) ?? [])
    : offers(time).daily;
  const night = connected
    ? (shop?.night?.items.map((x) => x.name) ?? [])
    : offers(time).night;
  const bundle = shop?.bundle;
  const date = (at: number) =>
    new Date(at).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });

  const shown = tab === 0 ? daily : tab === 1 ? night : list;
  function toggle(name: string) {
    const next = list.includes(name)
      ? list.filter((s) => s !== name)
      : [...list, name];
    save(next);
    if (profile) {
      changed();
      return;
    }
    status("");
    try {
      localStorage.valolist = JSON.stringify(next);
    } catch {
      status("Trình duyệt không lưu được wishlist.");
    }
  }
  function cards(items: string[], market = false) {
    return (
      <div
        className={
          market
            ? "grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
            : "grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        }
      >
        {items.map((name, i) => {
          const offer = connected
            ? (market
                ? shop?.night
                : tab === 3
                  ? bundle
                  : dailyPanel
              )?.items.find((o) => o.name === name)
            : undefined;
          const liked = list.includes(name),
            discount = connected
              ? (offer?.discount ?? 0)
              : market
                ? discounts[i]
                : 0;
          return (
            <motion.article
              initial={{ y: 8 }}
              animate={{ y: 0 }}
              key={name}
              style={
                {
                  "--tone": colors[Math.max(0, names.indexOf(name)) % 4],
                } as React.CSSProperties
              }
            >
              <div className="flex items-center justify-between">
                <span className="tier">
                  {discount
                    ? "−" + discount + "%"
                    : (catalog[name]?.tier || "Chưa rõ").toUpperCase()}
                </span>
                <button
                  aria-label={"Wishlist " + name}
                  aria-pressed={liked}
                  onClick={() => toggle(name)}
                  className="p-2"
                >
                  <Heart
                    size={20}
                    fill={liked ? "#ff5266" : "none"}
                    color={liked ? "#ff5266" : "white"}
                  />
                </button>
              </div>
              <div className="art">
                {catalog[name]?.icon ? (
                  <img
                    loading="lazy"
                    alt={name}
                    src={catalog[name]?.icon}
                    onError={(e) => {
                      e.currentTarget.hidden = true;
                    }}
                  />
                ) : (
                  <Diamond size={76} strokeWidth={1} />
                )}
              </div>
              <h3>{name}</h3>
              {connected ? (
                <div className="text-sm flex gap-2">
                  {offer?.vp ? offer.vp + " VP" : "Chưa có giá"}{" "}
                  {offer?.base && <s>{offer.base} VP</s>}
                </div>
              ) : !skins.includes(name) ? (
                <span className="text-sm text-slate-300">
                  {catalog[name]?.weapon || "Đã lưu"} · Chưa có giá
                </span>
              ) : (
                <>
                  <div className="flex gap-2 items-center text-sm">
                    <Diamond size={14} />{" "}
                    {Math.round(price(name) * (1 - discount / 100))} VP{" "}
                    {market && <s className="text-gray-400">{price(name)}</s>}
                  </div>
                </>
              )}
            </motion.article>
          );
        })}
      </div>
    );
  }
  return (
    <>
      <header>
        <nav>
          <strong>
            <i />
            VALOSTORE
          </strong>
          <div className="tabs">
            {tabs.map((label, i) => {
              const Icon = [Store, Moon, Heart][i];
              return (
                <button
                  key={label}
                  aria-pressed={tab === i}
                  onClick={() => setTab(i)}
                >
                  <Icon size={17} />
                  {label}
                  {i === 2 && " (" + list.length + ")"}
                </button>
              );
            })}
          </div>
          <Button variant="outline" onClick={() => dialog.current?.showModal()}>
            <Bell size={16} />
            Discord
          </Button>
        </nav>
      </header>
      <main>
        <p className="text-sm mb-5 text-slate-300">
          {connected ? (
            <>
              <b className="text-rose-400">VALOCHECK</b> ·{" "}
              {!shop
                ? "Đang đọc shop…"
                : shop.warning || "Dữ liệu đã chia sẻ · Tải lại để cập nhật"}
            </>
          ) : (
            <>
              <b className="text-rose-400">DEMO</b>　Ưu đãi và giá mô phỏng ·
              Không liên kết tài khoản Riot
            </>
          )}
        </p>
        {tab === 0 && connected && bundle && (
          <section>
            <small>FEATURED BUNDLE · {date(bundle.at)}</small>
            <h2 className="my-4">{bundle.title || "Bundle được chia sẻ"}</h2>
            <Button onClick={() => setTab(3)}>
              Xem {bundle.items.length} vật phẩm <ChevronRight size={16} />
            </Button>
          </section>
        )}
        {tab === 0 && connected && shop && !bundle && (
          <p>Featured Bundle · Chưa có bản chia sẻ.</p>
        )}
        {tab === 1 && shop?.night && (
          <p>
            Night Market ghi nhận lúc {date(shop.night.at)} · Chưa xác định ngày
            kết thúc.
          </p>
        )}
        {tab === 0 && !connected && (
          <section
            style={
              images.Oni
                ? {
                    backgroundImage:
                      "linear-gradient(90deg,#100f21,transparent),url(" +
                      images.Oni +
                      "),url(/sky.svg)",
                  }
                : {}
            }
          >
            <small>FEATURED BUNDLE</small>
            <h1>ONI</h1>
            <p className="mb-5">Phantom · Guardian · Bucky · Shorty · Claw</p>
            <Button
              onClick={() => {
                setTab(3);
              }}
            >
              7.100 VP <ChevronRight size={16} /> Xem skin Oni
            </Button>
          </section>
        )}
        <div className="flex flex-wrap justify-between gap-3 items-center my-6">
          <h2>
            {
              [
                "Daily Shop",
                "Night Market",
                "Wishlist",
                connected
                  ? bundle?.title || "Featured Bundle"
                  : "Oni · 7.100 VP",
              ][tab]
            }
          </h2>
          {tab === 0 && (!connected || dailyPanel) && (
            <span className="flex items-center gap-2 font-mono text-sm text-rose-300">
              <Clock3 size={16} />
              {connected ? "Đổi ngày sau " : "Làm mới sau "}
              {time
                ? new Date(86400000 - (time % 86400000))
                    .toISOString()
                    .slice(11, 19)
                : "--:--:--"}
            </span>
          )}
        </div>
        {connected && shop && tab < 2 && !shown.length && (
          <p>
            {tab === 0
              ? "Chưa có Daily Shop hôm nay."
              : "Chưa có dữ liệu Night Market."}
          </p>
        )}
        {tab === 2 && !list.length && (
          <p>Nhấn ♡ trên thẻ skin để thêm vào danh sách.</p>
        )}
        {time > 0 &&
          cards(
            tab === 3 && connected
              ? (bundle?.items.map((i) => i.name) ?? [])
              : tab === 3
                ? skins.filter((s) => s.startsWith("Oni "))
                : shown,
            tab === 1,
          )}
        {tab === 2 && (
          <>
            <div className="flex flex-wrap items-center justify-between my-6 gap-4">
              <h2>Danh mục skin · {filtered.length}</h2>
              <input
                aria-label="Tìm skin"
                placeholder="Tìm skin…"
                value={query}
                onChange={(e) => {
                  search(e.target.value);
                  more(24);
                }}
              />
            </div>
            <div className="flex flex-wrap gap-3 mb-5">
              <select
                className="bg-slate-800 rounded p-3"
                aria-label="Loại vũ khí"
                value={weapon}
                onChange={(e) => {
                  setWeapon(e.target.value);
                  more(24);
                }}
              >
                <option value="">Tất cả vũ khí</option>
                {Array.from(
                  new Set(Object.values(catalog).map((s) => s.weapon)),
                )
                  .sort()
                  .map((w) => (
                    <option key={w}>{w}</option>
                  ))}
              </select>
              <select
                className="bg-slate-800 rounded p-3"
                aria-label="Độ hiếm"
                value={tier}
                onChange={(e) => {
                  setTier(e.target.value);
                  more(24);
                }}
              >
                <option value="">Tất cả độ hiếm</option>
                {[
                  "Select",
                  "Deluxe",
                  "Premium",
                  "Exclusive",
                  "Ultra",
                  "Khác",
                ].map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
              <button
                onClick={() => {
                  setTier("");
                  setWeapon("");
                  search("");
                  more(24);
                }}
              >
                Xóa bộ lọc
              </button>
            </div>
            <p className="mb-4 text-slate-300 text-sm" role="status">
              {state === "loading"
                ? "Đang tải Valorant-API…"
                : state === "offline"
                  ? "Không tải được danh mục. Đang hiển thị 19 skin mẫu."
                  : connected
                    ? "Đối chiếu theo tên skin trong bản chia sẻ."
                    : "Chỉ 19 skin mẫu có thể xuất hiện trong shop và thông báo demo."}
            </p>
            {!filtered.length && <p>Không tìm thấy skin phù hợp.</p>}
            {cards(filtered.slice(0, limit))}
            {filtered.length > limit && (
              <div className="mt-5">
                <Button variant="outline" onClick={() => more(limit + 24)}>
                  Xem thêm · còn {filtered.length - limit}
                </Button>
              </div>
            )}
          </>
        )}
        {message && <p role="status">{message}</p>}
        <footer>
          VALOSTORE · Dự án cộng đồng độc lập, không được Riot Games tài trợ.
          Hình ảnh skin từ Valorant-API khi có kết nối.
        </footer>
      </main>
      <dialog ref={dialog}>
        <button
          className="float-right"
          aria-label="Đóng"
          onClick={() => dialog.current?.close()}
        >
          <X />
        </button>
        <h2>Discord</h2>
        {profile ? (
          <fieldset disabled={pending} className="grid gap-4 mt-4">
            <strong>{profile.label} · Tin nhắn riêng</strong>
            <label>
              <input
                type="checkbox"
                checked={sendDaily}
                onChange={(e) => {
                  setDaily(e.target.checked);
                  changed();
                }}
              />{" "}
              Nhận 4 skin mỗi sáng
            </label>
            <label>
              <input
                type="checkbox"
                checked={sendHits}
                onChange={(e) => {
                  setHits(e.target.checked);
                  changed();
                }}
              />{" "}
              Báo khi trùng wishlist
            </label>
            <span>
              {connected
                ? "Chỉ báo ưu đãi đã nhận trong ngày."
                : "Shop demo chung."}{" "}
              Lịch 07:05 giờ Việt Nam. Cho phép nhận tin nhắn riêng từ bot trong
              server.
            </span>
            <Button
              onClick={async () => {
                const row = {
                  ...profile,
                  daily: sendDaily,
                  alerts: sendHits,
                  wishlist: list,
                };
                setPending(true);
                try {
                  await post("save", row);
                  update?.(row);
                  mark?.(false);
                  status("Đã lưu wishlist và cài đặt.");
                } catch (e) {
                  status((e as Error).message);
                } finally {
                  setPending(false);
                }
              }}
            >
              Lưu cài đặt và {list.length} skin
            </Button>
          </fieldset>
        ) : (
          <>
            {" "}
            <p>
              Đồng bộ lại sau mỗi lần sửa wishlist. Kênh riêng nhận thông báo
              demo lúc 07:05 giờ Việt Nam nếu có skin trùng. Đồng bộ danh sách
              trống để tắt.
            </p>
            <p>Khớp hôm nay — {matches(time, list).join(", ") || "Không có"}</p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget;
                const key = new FormData(form).get("key");
                form.reset();
                status("Đang lưu…");
                const response = await fetch("/api/alerts", {
                  method: "PUT",
                  headers: { Authorization: "Bearer " + key },
                  body: JSON.stringify(list),
                }).catch(() => null);
                status(
                  response?.ok
                    ? "Đã đồng bộ."
                    : response?.status === 503
                      ? "Máy chủ chưa cấu hình Discord và cơ sở dữ liệu."
                      : response?.status === 403
                        ? "Khóa không đúng."
                        : "Không thể đồng bộ.",
                );
              }}
            >
              <input
                type="password"
                name="key"
                required
                placeholder="Khóa chủ web"
                aria-label="Khóa chủ web"
              />
              <Button>Đồng bộ {list.length} skin</Button>
            </form>
          </>
        )}
        <p role="status">{message}</p>
      </dialog>
    </>
  );
}
