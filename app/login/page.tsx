
import { Suspense } from "react";
import SigninPage from "../components/SigninPage";

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen" />}>
      <SigninPage />
    </Suspense>
  );
}
