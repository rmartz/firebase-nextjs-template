import { Suspense } from "react";
import { SignInForm } from "@/app/(auth)/sign-in/SignInForm";

export default function SignInPage() {
  return (
    <Suspense>
      <SignInForm />
    </Suspense>
  );
}
