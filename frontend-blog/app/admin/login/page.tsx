import { Suspense } from "react";
import { LoginForm } from "./LoginForm";

export const metadata = {
  title: "เข้าสู่ระบบ — chevfy admin",
  robots: { index: false, follow: false },
};

export default function LoginPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F5F3F2] dark:bg-[#1A1816] px-6 transition-colors duration-300">
      <Suspense>
        <LoginForm />
      </Suspense>
    </div>
  );
}
