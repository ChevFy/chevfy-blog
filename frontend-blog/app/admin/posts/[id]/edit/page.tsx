import { Suspense } from "react";
import { EditPostClient } from "./EditPostClient";

export const metadata = {
  title: "แก้ไขบทความ — chevfy admin",
  robots: { index: false, follow: false },
};

export default function EditPostPage() {
  return (
    <Suspense>
      <EditPostClient />
    </Suspense>
  );
}
