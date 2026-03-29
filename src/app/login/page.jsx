"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { saveSession } from "@/lib/auth-session";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function EyeIcon({ className }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeOffIcon({ className }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M3 3l18 18" />
      <path d="M10.6 10.6a3 3 0 0 0 4.24 4.24" />
      <path d="M9.88 5.09A10.94 10.94 0 0 1 12 5c6.5 0 10 7 10 7a13.16 13.16 0 0 1-3.05 4.19" />
      <path d="M6.61 6.61A13.53 13.53 0 0 0 2 12s3.5 7 10 7a9.77 9.77 0 0 0 4.39-1" />
    </svg>
  );
}

export default function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      if (!username || !password)
        throw new Error("Username dan password wajib diisi.");

      const { data: masyarakat } = await supabase
        .from("tb_masyarakat")
        .select("*")
        .eq("username", username)
        .eq("password", password)
        .maybeSingle();

      if (masyarakat) {
        saveSession({
          role: "masyarakat",
          id_user: masyarakat.id_user,
          nama: masyarakat.nama_lengkap,
          username: masyarakat.username,
        });
        return router.push("/lelangs");
      }

      const { data: petugas } = await supabase
        .from("tb_petugas")
        .select("*, tb_level(level)")
        .eq("username", username)
        .eq("password", password)
        .maybeSingle();

      if (petugas) {
        const role = petugas.tb_level.level;
        saveSession({
          role,
          id_petugas: petugas.id_petugas,
          nama: petugas.nama_petugas,
          username: petugas.username,
        });
        if (role === "administrator") return router.push("/beranda");
        return router.push("/petugas");
      }

      throw new Error("Username atau password salah.");
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="relative h-dvh overflow-hidden bg-[#8C1007] text-white">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(255,216,199,0.12),_transparent_28%),radial-gradient(circle_at_bottom_right,_rgba(62,7,3,0.35),_transparent_30%)]" />
      <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.05)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.05)_1px,transparent_1px)] bg-[size:72px_72px] opacity-50" />
      <div className="absolute inset-x-0 top-0 h-full bg-gradient-to-b from-[#4b0905]/20 via-transparent to-[#2d0503]/35" />

      <section className="relative mx-auto grid h-full max-w-7xl items-center gap-6 overflow-hidden px-4 py-4 sm:px-6 sm:py-6 lg:grid-cols-[1.08fr_0.92fr] lg:items-stretch lg:px-8">
        <div className="hidden rounded-[2rem] border border-white/15 bg-[#3E0703]/70 p-8 text-white shadow-2xl backdrop-blur lg:block">
          <div className="mb-8 flex items-center justify-between gap-4">
            <div className="rounded-2xl border border-white/12 bg-white/8 px-4 py-3">
              <Image
                src="/images/nawar.png"
                alt="Logo NawarYuk"
                width={210}
                height={64}
                className="w-full"
                sizes="(min-width: 1280px) 210px, 180px"
                style={{ width: "100%", maxWidth: "210px", height: "auto" }}
                priority
              />
            </div>
            <Badge className="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] uppercase tracking-[0.25em] text-white shadow-none">
              Platform Lelang
            </Badge>
          </div>

          <div className="max-w-xl space-y-6">
            <div className="space-y-3">
              <h1 className="text-4xl font-semibold tracking-tight text-balance text-white xl:text-5xl">
                Tempat penawaran dimulai, dipantau, dan dimenangkan.
              </h1>
              <p className="max-w-lg text-sm leading-7 text-white/72 xl:text-base">
                NawarYuk membantu peserta menemukan barang incaran, sementara
                petugas dan admin tetap bisa mengelola sesi lelang dengan alur
                yang tertib dan jelas.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <Card className="border-white/10 bg-[#8C1007]/55 py-0 text-white shadow-none">
                <CardContent className="space-y-2 p-5">
                  <p className="text-xs uppercase tracking-[0.2em] text-white/55">
                    Penawaran
                  </p>
                  <p className="text-2xl font-semibold tracking-tight">Live</p>
                  <p className="text-sm text-white/70">
                    Ikuti ritme lelang aktif yang bergerak cepat.
                  </p>
                </CardContent>
              </Card>
              <Card className="border-white/10 bg-[#8C1007]/55 py-0 text-white shadow-none">
                <CardContent className="space-y-2 p-5">
                  <p className="text-xs uppercase tracking-[0.2em] text-white/55">
                    Barang
                  </p>
                  <p className="text-2xl font-semibold tracking-tight">
                    Pilihan
                  </p>
                  <p className="text-sm text-white/70">
                    Telusuri item dengan harga pembuka yang transparan.
                  </p>
                </CardContent>
              </Card>
              <Card className="border-white/10 bg-[#8C1007]/55 py-0 text-white shadow-none">
                <CardContent className="space-y-2 p-5">
                  <p className="text-xs uppercase tracking-[0.2em] text-white/55">
                    Akses
                  </p>
                  <p className="text-2xl font-semibold tracking-tight">
                    Multi Role
                  </p>
                  <p className="text-sm text-white/70">
                    Cocok untuk masyarakat, petugas, dan administrator.
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>

        <div className="flex items-stretch justify-center lg:h-full">
          <Card className="flex h-full min-h-[520px] w-full max-w-lg flex-col justify-center border-white/14 bg-[#5a0905]/88 py-0 text-white shadow-2xl backdrop-blur lg:min-h-full">
            <CardHeader className="space-y-6 px-6 pt-8 sm:px-8 sm:pt-10">
              <CardTitle className="text-center text-2xl font-semibold tracking-tight sm:text-3xl">
                Masuk ke Sistem
              </CardTitle>

              <p className="text-center text-sm leading-6 text-white/72 sm:text-base">
                Masuk untuk mulai mengikuti lelang, memantau barang, dan
                mengakses fitur sesuai peran akunmu.
              </p>
            </CardHeader>

            <CardContent className="space-y-6 px-6 pb-8 sm:px-8 sm:pb-10">
              {error ? (
                <Alert
                  variant="destructive"
                  className="border-destructive/25 bg-destructive/5"
                >
                  <AlertTitle>Login gagal</AlertTitle>
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              ) : null}

              <form className="space-y-5" onSubmit={handleSubmit}>
                <div className="space-y-2">
                  <Label htmlFor="username" className="text-white">
                    Nama Pengguna
                  </Label>
                  <Input
                    id="username"
                    type="text"
                    placeholder="Masukkan nama pengguna"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    disabled={isLoading}
                    autoComplete="username"
                    className="h-11 rounded-xl border-white/12 bg-[#7b0d06]/80 text-white placeholder:text-white/45 focus-visible:border-[#ffd6b8] focus-visible:ring-[#ffd6b8]/20"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="password" className="text-white">
                    Kata Sandi
                  </Label>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="Masukkan kata sandi"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      disabled={isLoading}
                      autoComplete="current-password"
                      className="h-11 rounded-xl border-white/12 bg-[#7b0d06]/80 pr-12 text-white placeholder:text-white/45 focus-visible:border-[#ffd6b8] focus-visible:ring-[#ffd6b8]/20"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((value) => !value)}
                      className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-white/65 transition hover:text-white"
                      aria-label={
                        showPassword
                          ? "Sembunyikan kata sandi"
                          : "Lihat kata sandi"
                      }
                    >
                      {showPassword ? (
                        <EyeOffIcon className="size-4" />
                      ) : (
                        <EyeIcon className="size-4" />
                      )}
                    </button>
                  </div>
                </div>

                <Button
                  type="submit"
                  size="lg"
                  className="h-11 w-full rounded-xl bg-[#2b0402] text-white hover:bg-[#220302]"
                  disabled={isLoading}
                >
                  {isLoading ? "Memproses..." : "Masuk ke Sistem"}
                </Button>

                <div className="text-center text-sm text-white/72">
                  Belum punya akun?{" "}
                  <Link
                    href="/register"
                    className="font-semibold text-[#fff0c4] underline underline-offset-4 hover:text-white"
                  >
                    Registrasi di sini
                  </Link>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      </section>
    </main>
  );
}
