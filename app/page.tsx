import { group, ready, guild, viewer, sql } from "./group";
import Store, { Profiles, type Profile } from "./store";
export const dynamic = "force-dynamic";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if (!group) return <Store />;
  const error = (await searchParams).error;
  const id = await viewer().catch(() => null);
  if (!id)
    return (
      <main>
        <section>
          <small>VALOSTORE / DISCORD</small>
          <h2 className="my-6">Cửa hàng dành cho thành viên</h2>
          <p className="mb-6">
            {!ready
              ? "Chưa cấu hình đủ biến máy chủ."
              : error === "member"
                ? "Bạn cần tham gia server Discord và hoàn tất xác minh thành viên."
                : error
                  ? "Đăng nhập chưa thành công. Kiểm tra quyền của bot và thử lại."
                  : "Đăng nhập để quản lý wishlist và nhận tin nhắn riêng."}
          </p>
          {ready && (
            <a className="bg-rose-500 rounded-md p-3" href="/api/discord/login">
              Đăng nhập bằng Discord
            </a>
          )}
        </section>
      </main>
    );
  const rows = await sql!<
    Profile[]
  >`select label,wishlist,daily,alerts from valo_profiles where guild=${guild} and member_id=${id} order by label`;
  return (
    <Profiles
      connected={!!process.env.VALOCHECK_SOURCES}
      initial={Array.from(rows)}
    />
  );
}
