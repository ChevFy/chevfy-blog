import { PostEditor } from "@/components/admin/PostEditor";

export const metadata = {
  title: "เขียนบทความใหม่ — chevfy admin",
  robots: { index: false, follow: false },
};

export default function NewPostPage() {
  return <PostEditor />;
}
