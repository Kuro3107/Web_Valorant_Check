"use client";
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

const tabs = ["Cửa hàng", "Night Market", "Wishlist"];
const colors = ["#8974ff", "#ff597b", "#2bb9c9", "#e39745"];
type Asset = { displayName: string; displayIcon: string; levels?: Asset[] };
export default function Page() {
  const [tab, setTab] = useState(0),
    [time, tick] = useState(0),
    [list, save] = useState<string[]>([]),
    [images, setImages] = useState<Record<string, string>>({}),
    [message, status] = useState(""),
    [query, search] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    tick(Date.now());
    const id = setInterval(() => tick(Date.now()), 1000);
    try {
      const saved = JSON.parse(localStorage.valolist || "[]");
      if (Array.isArray(saved)) save(skins.filter((s) => saved.includes(s)));
    } catch {}
    for (const path of ["weapons/skins", "bundles"]) {
      fetch("https://valorant-api.com/v1/" + path + "?language=en-US", {
        signal: AbortSignal.timeout(15000),
      })
        .then((r) => r.json())
        .then(({ data }: { data: Asset[] }) => {
          const entries = data
            .filter(
              (a) => skins.includes(a.displayName) || a.displayName === "Oni",
            )
            .map((a) => [
              a.displayName,
              a.displayIcon || a.levels?.[0]?.displayIcon,
            ]);
          setImages((old) => ({ ...old, ...Object.fromEntries(entries) }));
        })
        .catch(() => {});
    }
    return () => clearInterval(id);
  }, []);
  const { daily, night } = offers(time);
  const shown = tab === 0 ? daily : tab === 1 ? night : list;
  function toggle(name: string) {
    const next = list.includes(name)
      ? list.filter((s) => s !== name)
      : [...list, name];
    save(next);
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
          const liked = list.includes(name),
            discount = market ? [32, 21, 44, 17, 28, 39][i] : 0;
          return (
            <motion.article
              initial={{ y: 8 }}
              animate={{ y: 0 }}
              key={name}
              style={
                {
                  "--tone": colors[skins.indexOf(name) % 4],
                } as React.CSSProperties
              }
            >
              <div className="flex items-center justify-between">
                <span className="tier">
                  {discount
                    ? "−" + discount + "%"
                    : price(name) > 2000
                      ? "EXCLUSIVE"
                      : "PREMIUM"}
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
                {images[name] ? (
                  <img
                    alt=""
                    src={images[name]}
                    onError={(e) => {
                      e.currentTarget.hidden = true;
                    }}
                  />
                ) : (
                  <Diamond size={76} strokeWidth={1} />
                )}
              </div>
              <h3>{name}</h3>
              <div className="flex gap-2 items-center text-sm">
                <Diamond size={14} />{" "}
                {Math.round(price(name) * (1 - discount / 100))} VP{" "}
                {market && <s className="text-gray-400">{price(name)}</s>}
              </div>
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
          <b className="text-rose-400">DEMO</b>　Ưu đãi và giá mô phỏng · Không
          liên kết tài khoản Riot
        </p>
        {tab === 0 && (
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
            {["Daily Shop", "Night Market", "Wishlist", "Oni · 7.100 VP"][tab]}
          </h2>
          {tab === 0 && (
            <span className="flex items-center gap-2 font-mono text-sm text-rose-300">
              <Clock3 size={16} />
              Làm mới sau{" "}
              {time
                ? new Date(86400000 - (time % 86400000))
                    .toISOString()
                    .slice(11, 19)
                : "--:--:--"}
            </span>
          )}
        </div>
        {tab === 2 && !list.length && (
          <p>Nhấn ♡ trên thẻ skin để thêm vào danh sách.</p>
        )}
        {time > 0 &&
          cards(
            tab === 3 ? skins.filter((s) => s.startsWith("Oni ")) : shown,
            tab === 1,
          )}
        {tab === 2 && (
          <>
            <div className="flex flex-wrap items-center justify-between my-6 gap-4">
              <h2>Danh mục demo</h2>
              <input
                aria-label="Tìm skin"
                placeholder="Tìm skin…"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </div>
            {cards(
              skins.filter((s) =>
                s.toLowerCase().includes(query.toLowerCase()),
              ),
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
        <p>
          Đồng bộ lại sau mỗi lần sửa wishlist. Kênh riêng nhận thông báo demo
          lúc 07:05 giờ Việt Nam nếu có skin trùng. Đồng bộ danh sách trống để
          tắt.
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
        <p role="status">{message}</p>
      </dialog>
    </>
  );
}
