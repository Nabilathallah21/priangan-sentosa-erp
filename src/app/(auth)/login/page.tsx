"use client";
import { BossResetRequestModal } from "@/components/auth/BossResetRequestModal";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Factory, Lock, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ThemeToggle } from "@/components/theme/ThemeToggle";

export default function LoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const res = await signIn("credentials", {
      identifier,
      password,
      redirect: false,
    });

    setLoading(false);

    if (res?.error) {
      setError("Username/email atau password salah, atau akun tidak aktif.");
      return;
    }

    router.push("/");
    router.refresh();
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F7F8FA] p-4 dark:bg-background">
      <div className="fixed right-4 top-4"><ThemeToggle /></div>
      <div className="w-full max-w-md space-y-4">
        <Card className="border-[#E5E7EB] shadow-sm dark:border-[#334155] dark:bg-[#1E293B]">
          <CardHeader className="space-y-2 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#E8EEF8] text-[#526D9B] dark:bg-[#243248] dark:text-[#93B4E6]">
              <Factory className="h-6 w-6" />
            </div>
            <CardTitle className="text-xl font-semibold text-[#1F2937] dark:text-[#F1F5F9]">
              Priangan Sentosa ERP
            </CardTitle>
            <CardDescription className="text-[#6B7280] dark:text-[#94A3B8]">
              PT Priangan Sentosa — Sistem Manufaktur, Gudang &amp; Distribusi
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="rounded-md bg-[#F4DFDF] px-3 py-2 text-sm text-[#BB6D70] dark:bg-[#3F2326] dark:text-[#EA9B9E] font-medium">
                  {error}
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="identifier">Username atau Email</Label>
                <div className="relative">
                  <User className="absolute left-3 top-2.5 h-4 w-4 text-[#6B7280] dark:text-[#94A3B8]" />
                  <Input
                    id="identifier"
                    placeholder="Masukkan username atau email"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    className="pl-9"
                    required
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-2.5 h-4 w-4 text-[#6B7280] dark:text-[#94A3B8]" />
                  <Input
                    id="password"
                    type="password"
                    placeholder="••••••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pl-9"
                    required
                  />
                </div>
              </div>
              <Button
                type="submit"
                disabled={loading}
                className="w-full bg-[#526D9B] hover:bg-[#435b84] text-white"
              >
                {loading ? "Memverifikasi..." : "Masuk ke Sistem"}
              </Button>
            </form>
      <div className="mt-3 text-center"><BossResetRequestModal /></div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}