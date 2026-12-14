import type { Metadata } from "next";
import { geistSans, geistMono, ibmPlexThaiLooped } from "@/lib/fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: "Chevfy Blog",
  description: "แบ่งปันความรู้และมุมมองเรื่อง programming, เทคโนโลยี, ไลฟ์สไตล์ และความคิดที่อยากส่งต่อ",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="th"
      className={`${geistSans.variable} ${geistMono.variable} ${ibmPlexThaiLooped.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        {/* Prevent dark-mode FOUC — runs before paint */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem('theme'),d=window.matchMedia('(prefers-color-scheme: dark)').matches;if(t==='dark'||(!t&&d))document.documentElement.classList.add('dark')}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
