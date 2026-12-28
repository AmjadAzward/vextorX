import "./style.css";
import { GeistSans } from "geist/font/sans";
import "@fontsource/jetbrains-mono/400.css";
export const metadata = { title: "VectorX · Search infrastructure" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={GeistSans.className}>{children}</body>
    </html>
  );
}
