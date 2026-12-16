import "./style.css";
export const metadata = { title: "Valostore • Cửa hàng demo" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
