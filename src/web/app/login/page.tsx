import type { Metadata } from "next";
import { SignInHeader } from "@/components/auth/sign-in-header";
import { SignInForm } from "@/components/auth/sign-in-form";

export const metadata: Metadata = {
  title: "Sign in — Ledgerline",
  description:
    "One-time magic link or Google sign-in for course purchases. No passwords.",
};

/**
 * Public sign-in page (design doc §9 routes): magic-link request form +
 * Google button. Auth itself lives entirely in the .NET API (§5); this page
 * only kicks off the flows.
 */
export default function LoginPage() {
  return (
    <>
      <SignInHeader />
      <main className="grid min-h-[calc(100vh-64px)] place-items-center px-6 pt-12 pb-24">
        <SignInForm />
      </main>
    </>
  );
}