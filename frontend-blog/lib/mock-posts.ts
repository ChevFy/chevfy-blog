import type { Post } from "@/components/PostCard";

// Unsplash images — free, no auth needed. Each URL pinned to exact photo ID.
export const MOCK_POSTS: Post[] = [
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
