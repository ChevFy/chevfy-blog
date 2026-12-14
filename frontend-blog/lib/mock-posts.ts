export interface MockPost {
  id: string;
  title: string;
  excerpt: string;
  slug: string;
  publishedAt: string;
  tags: string[];
  coverImage: string | null;
}

export interface MockPostDetail extends MockPost {
  content: string; // markdown-like HTML string
  readingTime: number; // minutes
}

// Seed fixtures used by scripts/seed.ts only.
// Unsplash images — free, no auth needed. Each URL pinned to exact photo ID.
export const MOCK_POSTS: MockPost[] = [
  {
    id: "1",
    title: "เริ่มต้นกับ Next.js 15 App Router อย่างถูกต้อง",
    excerpt:
      "สรุปสิ่งที่เปลี่ยนแปลงใน Next.js 15 และวิธีใช้ App Router ให้ได้ประโยชน์สูงสุด ตั้งแต่ layout จนถึง Server Actions",
    slug: "getting-started-nextjs-15",
    publishedAt: "2026-11-28",
    tags: ["Next.js", "React", "Web Dev"],
    coverImage:
      "https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=800&q=80",
  },
  {
    id: "2",
    title: "ทำความเข้าใจ TypeScript Generics ให้ได้ครั้งเดียว",
    excerpt:
      "Generics คืออะไร ใช้งานอย่างไร และทำไมถึงสำคัญใน TypeScript — อธิบายตั้งแต่ต้นจนใช้งานจริงได้",
    slug: "typescript-generics-explained",
    publishedAt: "2026-11-20",
    tags: ["TypeScript", "Programming"],
    coverImage:
      "https://images.unsplash.com/photo-1516116216624-53e697fedbea?w=800&q=80",
  },
  {
    id: "3",
    title: "Design System กับ Tailwind CSS v4",
    excerpt:
      "วิธีสร้าง design system ที่ consistent ด้วย Tailwind CSS v4 และ CSS custom properties โดยไม่ต้องพึ่ง component library",
    slug: "design-system-tailwind-css",
    publishedAt: "2026-11-15",
    tags: ["CSS", "Design", "Tailwind"],
    coverImage:
      "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=800&q=80",
  },
  {
    id: "4",
    title: "FastAPI + PostgreSQL: บทเรียนจาก Homelab",
    excerpt:
      "ประสบการณ์ตั้ง backend ด้วย FastAPI + PostgreSQL บน Docker ที่บ้าน พร้อม Cloudflare Tunnel expose ออก internet",
    slug: "fastapi-postgresql-homelab",
    publishedAt: "2026-11-08",
    tags: ["Python", "FastAPI", "Docker"],
    coverImage:
      "https://images.unsplash.com/photo-1544197150-b99a580bb7a8?w=800&q=80",
  },
  {
    id: "5",
    title: "Cloudflare R2 vs S3: ประหยัดได้แค่ไหน?",
    excerpt:
      "เปรียบเทียบ Cloudflare R2 กับ AWS S3 ในแง่ราคา performance และการ setup สำหรับ image storage ของบล็อก",
    slug: "cloudflare-r2-vs-s3",
    publishedAt: "2026-11-01",
    tags: ["Cloud", "Cloudflare"],
    coverImage:
      "https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=800&q=80",
  },
  {
    id: "6",
    title: "Git Workflow สำหรับ Solo Developer",
    excerpt:
      "วิธี manage git branch, commit message style และ PR ตอนทำงานคนเดียว ให้ log อ่านง่ายและ rollback ได้ตลอด",
    slug: "git-workflow-solo-developer",
    publishedAt: "2026-10-25",
    tags: ["Git", "DevOps"],
    coverImage:
      "https://images.unsplash.com/photo-1556075798-4825dfaaf498?w=800&q=80",
  },
  {
    id: "7",
    title: "Tailwind CSS v4: สิ่งที่เปลี่ยนไปและควรรู้",
    excerpt:
      "v4 เปลี่ยน config จาก JS เป็น CSS-first ทั้งหมด มี performance ดีขึ้นยังไง และ migrate จาก v3 ต้องทำอะไรบ้าง",
    slug: "tailwind-css-v4-changes",
    publishedAt: "2026-10-18",
    tags: ["CSS", "Tailwind"],
    coverImage:
      "https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=800&q=80",
  },
  {
    id: "8",
    title: "Docker Compose สำหรับ Development Environment",
    excerpt:
      "ตั้ง dev environment ด้วย Docker Compose ให้ทุกคนในทีมได้ environment เดียวกัน ไม่มีปัญหา 'works on my machine'",
    slug: "docker-compose-dev-environment",
    publishedAt: "2026-10-10",
    tags: ["Docker", "DevOps"],
    coverImage:
      "https://images.unsplash.com/photo-1605745341112-85968b19335b?w=800&q=80",
  },
  {
    id: "9",
    title: "React Server Components ทำความเข้าใจใหม่",
    excerpt:
      "RSC ไม่ใช่แค่ server-side rendering แบบเดิม — มันเปลี่ยน mental model ของ React ไปเลย อธิบายตั้งแต่ต้น",
    slug: "react-server-components-explained",
    publishedAt: "2026-09-30",
    tags: ["React", "Next.js", "Web Dev"],
    coverImage:
      "https://images.unsplash.com/photo-1633356122544-f134324a6cee?w=800&q=80",
  },
];

export const ALL_TAGS = [...new Set(MOCK_POSTS.flatMap((p) => p.tags))].sort();

// Full content for 2 posts — others derive placeholder markdown in scripts/seed.ts
export const POST_DETAILS: Record<string, MockPostDetail> = {
  "getting-started-nextjs-15": {
    ...MOCK_POSTS[0],
    readingTime: 8,
    content: `
<h2>ทำไมถึงต้องสนใจ App Router?</h2>
<p>ก่อนหน้านี้ Next.js ใช้ Pages Router ซึ่งทำงานด้วย <code>getServerSideProps</code> และ <code>getStaticProps</code> แต่พอ React ออก Server Components มา Vercel ก็ตัดสินใจ redesign routing ใหม่ทั้งหมดใน Next.js 13 และสมบูรณ์จริงๆ ใน v15</p>

<h2>ความแตกต่างหลักๆ</h2>
<p>ใน App Router ทุก component เป็น <strong>Server Component by default</strong> ต่างจาก Pages Router ที่ทุกอย่างรันบน client ถ้าอยากให้เป็น Client Component ต้องใส่ <code>"use client"</code> ที่ต้นไฟล์</p>

<pre><code>// Server Component (default) — ไม่ต้องทำอะไรพิเศษ
async function BlogPage() {
  const posts = await db.posts.findMany(); // query DB โดยตรงได้เลย
  return &lt;PostList posts={posts} /&gt;;
}

// Client Component — ต้องประกาศ
"use client";
import { useState } from "react";

function SearchBar() {
  const [query, setQuery] = useState("");
  // ...
}</code></pre>

<h2>Layout และ Nested Routes</h2>
<p>App Router ใช้โฟลเดอร์เป็น route segment และทุก segment มี <code>layout.tsx</code> ของตัวเองได้ ทำให้ share layout ระหว่าง page ง่ายมากโดยไม่ต้อง re-render ทุกครั้งที่ navigate</p>

<pre><code>app/
  layout.tsx          ← root layout (Navbar, Footer)
  page.tsx            ← /
  blog/
    layout.tsx        ← blog layout (sidebar, breadcrumb)
    page.tsx          ← /blog
    [slug]/
      page.tsx        ← /blog/some-post</code></pre>

<h2>Server Actions</h2>
<p>ฟีเจอร์ที่ผมชอบที่สุดใน v15 — เขียน function ที่รันบน server โดยตรงใน component ไม่ต้องสร้าง API route แยก</p>

<pre><code>async function submitComment(formData: FormData) {
  "use server"; // บอก Next.js ว่า function นี้รัน server เท่านั้น
  const comment = formData.get("comment");
  await db.comments.create({ data: { text: comment } });
  revalidatePath("/blog/[slug]");
}

// ใช้ใน form
&lt;form action={submitComment}&gt;
  &lt;input name="comment" /&gt;
  &lt;button type="submit"&gt;ส่ง&lt;/button&gt;
&lt;/form&gt;</code></pre>

<h2>สรุป</h2>
<p>App Router เปลี่ยน mental model ของ Next.js ค่อนข้างมาก แต่เมื่อเข้าใจแล้วมันทำให้โค้ดสะอาดและ performance ดีขึ้นอย่างเห็นได้ชัด โดยเฉพาะ streaming และ Suspense ที่ทำให้ UX ดีขึ้นโดยไม่ต้องพยายามมาก</p>
    `.trim(),
  },
  "typescript-generics-explained": {
    ...MOCK_POSTS[1],
    readingTime: 10,
    content: `
<h2>Generics คืออะไร?</h2>
<p>Generics คือวิธีเขียน function หรือ type ที่ทำงานกับ type หลายๆ แบบ โดยไม่ต้องสูญเสีย type safety — พูดง่ายๆ คือ "type แบบ placeholder" ที่จะถูกกำหนดจริงๆ ตอน call</p>

<h2>ปัญหาที่ Generics แก้</h2>
<p>ลองนึกภาพว่าอยากเขียน function ที่รับ array และ return ตัวแรก</p>

<pre><code>// ❌ แบบนี้ทำให้ TypeScript ไม่รู้ type ของ return value
function first(arr: any[]): any {
  return arr[0];
}

// ❌ เขียนซ้ำทุก type ก็ไม่ practical
function firstNumber(arr: number[]): number { return arr[0]; }
function firstString(arr: string[]): string { return arr[0]; }

// ✅ Generic — เขียนครั้งเดียว ใช้ได้ทุก type
function first&lt;T&gt;(arr: T[]): T {
  return arr[0];
}</code></pre>

<h2>Syntax พื้นฐาน</h2>
<p><code>&lt;T&gt;</code> คือชื่อ type parameter (ใช้ตัวอักษรอะไรก็ได้ แต่ T, U, K, V เป็น convention)</p>

<pre><code>// Generic function
function identity&lt;T&gt;(value: T): T {
  return value;
}

// Generic interface
interface ApiResponse&lt;T&gt; {
  data: T;
  status: number;
  message: string;
}

// ใช้งาน
const response: ApiResponse&lt;Post[]&gt; = await fetchPosts();
//                            ^^^^^^ TypeScript รู้ว่า data เป็น Post[]</code></pre>

<h2>Constraints — จำกัด type ที่ใช้ได้</h2>
<p>บางครั้งอยากให้ T มี property บางอย่างแน่ๆ ใช้ <code>extends</code> จำกัดได้</p>

<pre><code>// T ต้องมี property "id" เป็น string หรือ number
function getById&lt;T extends { id: string | number }&gt;(
  items: T[],
  id: string | number
): T | undefined {
  return items.find((item) =&gt; item.id === id);
}

const user = getById(users, "user-123"); // TypeScript รู้ว่า return เป็น User | undefined</code></pre>

<h2>Real-world: Generic React component</h2>
<pre><code>interface SelectProps&lt;T&gt; {
  options: T[];
  value: T;
  onChange: (value: T) => void;
  getLabel: (option: T) => string;
}

function Select&lt;T&gt;({ options, value, onChange, getLabel }: SelectProps&lt;T&gt;) {
  return (
    &lt;select value={getLabel(value)} onChange={(e) =&gt; {
      const selected = options.find((o) =&gt; getLabel(o) === e.target.value);
      if (selected) onChange(selected);
    }}&gt;
      {options.map((opt) =&gt; (
        &lt;option key={getLabel(opt)}&gt;{getLabel(opt)}&lt;/option&gt;
      ))}
    &lt;/select&gt;
  );
}

// ใช้กับ type ไหนก็ได้ แบบ type-safe
&lt;Select
  options={users}
  value={selectedUser}
  onChange={setSelectedUser}
  getLabel={(u) =&gt; u.name}
/&gt;</code></pre>

<h2>สรุป</h2>
<p>Generics ทำให้โค้ดยืดหยุ่นโดยไม่ต้องแลกกับ type safety ครั้งแรกอาจดู intimidating แต่เมื่อเข้าใจ pattern พื้นฐานแล้ว จะเขียน TypeScript ได้สนุกและ confident มากขึ้นมาก</p>
    `.trim(),
  },
};
