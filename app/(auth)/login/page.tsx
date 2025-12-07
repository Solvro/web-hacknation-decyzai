"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useActionState, useEffect, useState } from "react";

import { AuthForm } from "@/components/auth-form";
import { SubmitButton } from "@/components/submit-button";
import { toast } from "@/components/toast";
import { type LoginActionState, login } from "../actions";

const DEMO_EMAIL = "demo@demo.com";
const DEMO_PASSWORD = "DemoPass123!";

export default function Page() {
  const router = useRouter();

  const [email, setEmail] = useState(DEMO_EMAIL);
  const [isSuccessful, setIsSuccessful] = useState(false);

  const [state, formAction] = useActionState<LoginActionState, FormData>(
    login,
    {
      status: "idle",
    }
  );

  const { update: updateSession } = useSession();

  // biome-ignore lint/correctness/useExhaustiveDependencies: router and updateSession are stable refs
  useEffect(() => {
    if (state.status === "failed") {
      toast({
        type: "error",
        description: "Nieprawidłowe dane logowania!",
      });
    } else if (state.status === "invalid_data") {
      toast({
        type: "error",
        description: "Nie udało się zweryfikować danych!",
      });
    } else if (state.status === "success") {
      setIsSuccessful(true);
      updateSession();
      router.refresh();
    }
  }, [state.status]);

  const handleSubmit = (formData: FormData) => {
    setEmail(formData.get("email") as string);
    formAction(formData);
  };

  return (
    <div className="flex h-dvh w-screen items-start justify-center bg-background pt-12 md:items-center md:pt-0">
      <div className="flex w-full max-w-md flex-col gap-12 overflow-hidden rounded-2xl">
        <div className="flex flex-col items-center justify-center gap-2 px-4 text-center sm:px-16">
          <h3 className="font-semibold text-xl dark:text-zinc-50">
            Zaloguj się
          </h3>
          <p className="text-gray-500 text-sm dark:text-zinc-400">
            Użyj swojego adresu email i hasła, aby się zalogować
          </p>
        </div>
        <AuthForm
          action={handleSubmit}
          defaultEmail={email}
          defaultPassword={DEMO_PASSWORD}
        >
          <SubmitButton isSuccessful={isSuccessful}>Zaloguj się</SubmitButton>
          <p className="mt-4 text-center text-gray-600 text-sm dark:text-zinc-400">
            {"Nie masz konta? "}
            <Link
              className="font-semibold text-gray-800 hover:underline dark:text-zinc-200"
              href="/register"
            >
              Zarejestruj się
            </Link>
          </p>
        </AuthForm>
      </div>
    </div>
  );
}
