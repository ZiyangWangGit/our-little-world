import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "我们的世界 · Our Little World", description: "一个只属于我们的像素小镇" };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="zh-CN"><body>{children}</body></html>;
}
