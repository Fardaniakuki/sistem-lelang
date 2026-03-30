"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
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

function setPasswordValidationMessage(event) {
  event.currentTarget.setCustomValidity("Kata sandi minimal 6 karakter.");
}

function clearValidationMessage(event) {
  event.currentTarget.setCustomValidity("");
}

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    nama_lengkap: "",
    username: "",
    password: "",
    telp: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [phoneWarning, setPhoneWarning] = useState("");

  const sanitizePhone = (value) => value.replace(/\D/g, "").slice(0, 15);
  const checkUsernameExists = async (username) => {
    const normalizedUsername = username.trim();
    const [masyarakatResult, petugasResult] = await Promise.all([
      supabase.from("tb_masyarakat").select("id_user").eq("username", normalizedUsername).maybeSingle(),
      supabase.from("tb_petugas").select("id_petugas").eq("username", normalizedUsername).maybeSingle(),
    ]);

    if (masyarakatResult.error) throw masyarakatResult.error;
    if (petugasResult.error) throw petugasResult.error;

    return Boolean(masyarakatResult.data || petugasResult.data);
  };

  const handleChange = (field, value) => {
    if (field === "telp") {
      setPhoneWarning(/\D/.test(value) ? "Nomor telepon hanya boleh diisi angka." : "");
    }

    setForm((current) => ({
      ...current,
      [field]: field === "telp" ? sanitizePhone(value) : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      if (!form.nama_lengkap || !form.username || !form.password) {
        throw new Error("Nama lengkap, nama pengguna, dan kata sandi wajib diisi.");
      }

      if (form.telp && (form.telp.length < 10 || form.telp.length > 15)) {
        throw new Error("Nomor telepon harus terdiri dari 10 sampai 15 angka.");
      }

      if (await checkUsernameExists(form.username)) {
        throw new Error("Nama pengguna sudah digunakan.");
      }

      const { error: insertError } = await supabase.from("tb_masyarakat").insert({
        nama_lengkap: form.nama_lengkap,
        username: form.username.trim(),
        password: form.password,
        telp: form.telp,
      });

      if (insertError) {
        if (insertError.code === "23505") {
          throw new Error("Nama pengguna sudah digunakan.");
        }

        throw insertError;
      }

      router.push("/login");
    } catch (err) {
      setError(err.message || "Registrasi gagal.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#8C1007] text-white">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(255,216,199,0.12),_transparent_28%),radial-gradient(circle_at_bottom_right,_rgba(62,7,3,0.35),_transparent_30%)]" />
      <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.05)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.05)_1px,transparent_1px)] bg-[size:72px_72px] opacity-50" />
      <div className="absolute inset-x-0 top-0 h-full bg-gradient-to-b from-[#4b0905]/20 via-transparent to-[#2d0503]/35" />

      <section className="relative mx-auto flex min-h-screen max-w-7xl items-center px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <div className="mx-auto grid w-full max-w-5xl overflow-hidden rounded-[2rem] border border-white/15 bg-[#4a0805]/80 shadow-2xl backdrop-blur lg:max-w-[86%] lg:grid-cols-[0.95fr_1.05fr] lg:items-stretch">
        <div className="hidden bg-[#4a0805]/80 p-7 text-white lg:flex lg:flex-col lg:justify-center xl:p-8">
          <div className="mb-8 flex items-center justify-start">
            <Badge className="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] uppercase tracking-[0.25em] text-white shadow-none">
              Registrasi Pengguna
            </Badge>
          </div>

          <div className="mx-auto flex w-full max-w-lg flex-col justify-center space-y-6">
            <div className="space-y-3">
              <h1 className="text-4xl font-semibold tracking-tight text-balance text-white xl:text-5xl">
                Buat akun untuk mulai ikut menawar.
              </h1>
              <p className="max-w-lg text-sm leading-7 text-white/72 xl:text-base">
                Registrasi ini ditujukan untuk masyarakat agar bisa mengikuti lelang, melihat barang, dan
                melakukan penawaran sesuai alur sistem.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <Card className="border-white/10 bg-[#8C1007]/55 py-0 text-white shadow-none">
                <CardContent className="space-y-2 p-5">
                  <p className="text-xs uppercase tracking-[0.2em] text-white/55">
                    Akun
                  </p>
                  <p className="text-2xl font-semibold tracking-tight">Baru</p>
                  <p className="text-sm text-white/70">
                    Buat akun untuk mulai ikut proses lelang.
                  </p>
                </CardContent>
              </Card>
              <Card className="border-white/10 bg-[#8C1007]/55 py-0 text-white shadow-none">
                <CardContent className="space-y-2 p-5">
                  <p className="text-xs uppercase tracking-[0.2em] text-white/55">
                    Barang
                  </p>
                  <p className="text-2xl font-semibold tracking-tight">
                    Siap
                  </p>
                  <p className="text-sm text-white/70">
                    Lihat barang dan ikuti penawaran yang tersedia.
                  </p>
                </CardContent>
              </Card>
              <Card className="border-white/10 bg-[#8C1007]/55 py-0 text-white shadow-none">
                <CardContent className="space-y-2 p-5">
                  <p className="text-xs uppercase tracking-[0.2em] text-white/55">
                    Akses
                  </p>
                  <p className="text-2xl font-semibold tracking-tight">
                    Mudah
                  </p>
                  <p className="text-sm text-white/70">
                    Masuk dan mulai menawar dengan alur yang jelas.
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-center">
          <Card className="flex w-full max-w-[90%] rounded-none border-0 bg-[#4a0805]/80 py-0 text-white shadow-none backdrop-blur">
            <CardHeader className="space-y-6 px-6 pt-10 sm:px-10 sm:pt-12">
              <div className="flex justify-center">
                <Image
                  src="/images/nawar.png"
                  alt="Logo NawarYuk"
                  width={180}
                  height={56}
                  className="w-full"
                  sizes="180px"
                  style={{ width: "100%", maxWidth: "180px", height: "auto" }}
                />
              </div>
              <CardTitle className="text-center text-2xl font-semibold tracking-tight sm:text-3xl">
                Registrasi Masyarakat
              </CardTitle>
              <p className="text-center text-sm leading-6 text-white/72 sm:text-base">
                Isi data berikut untuk membuat akun pengguna baru.
              </p>
            </CardHeader>

            <CardContent className="space-y-6 px-6 pb-10 sm:px-10 sm:pb-12">
              {error ? (
                <Alert variant="destructive" className="border-destructive/25 bg-destructive/5">
                  <AlertTitle>Registrasi gagal</AlertTitle>
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              ) : null}

              <form className="space-y-5" onSubmit={handleSubmit}>
                <div className="space-y-2">
                  <Label htmlFor="nama_lengkap" className="text-white">
                    Nama Lengkap
                  </Label>
                  <Input
                    id="nama_lengkap"
                    value={form.nama_lengkap}
                    onChange={(e) => handleChange("nama_lengkap", e.target.value)}
                    placeholder="Masukkan nama lengkap"
                    className="h-11 rounded-xl border-white/12 bg-[#7b0d06]/80 text-white placeholder:text-white/45 focus-visible:border-[#ffd6b8] focus-visible:ring-[#ffd6b8]/20"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="username" className="text-white">
                    Nama Pengguna
                  </Label>
                  <Input
                    id="username"
                    value={form.username}
                    onChange={(e) => handleChange("username", e.target.value)}
                    placeholder="Masukkan nama pengguna"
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
                      value={form.password}
                      onChange={(e) => handleChange("password", e.target.value)}
                      onInvalid={setPasswordValidationMessage}
                      onInput={clearValidationMessage}
                      placeholder="Masukkan kata sandi"
                      className="h-11 rounded-xl border-white/12 bg-[#7b0d06]/80 pr-12 text-white placeholder:text-white/45 focus-visible:border-[#ffd6b8] focus-visible:ring-[#ffd6b8]/20"
                      minLength={6}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((value) => !value)}
                      className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-white/65 transition hover:text-white"
                      aria-label={showPassword ? "Sembunyikan kata sandi" : "Lihat kata sandi"}
                    >
                      {showPassword ? <EyeIcon className="size-4" /> : <EyeOffIcon className="size-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="telp" className="text-white">
                    Nomor Telepon
                  </Label>
                  <Input
                    id="telp"
                    value={form.telp}
                    onChange={(e) => handleChange("telp", e.target.value)}
                    placeholder="Masukkan nomor telepon"
                    inputMode="numeric"
                    pattern="[0-9]{10,15}"
                    minLength={10}
                    maxLength={15}
                    className="h-11 rounded-xl border-white/12 bg-[#7b0d06]/80 text-white placeholder:text-white/45 focus-visible:border-[#ffd6b8] focus-visible:ring-[#ffd6b8]/20"
                  />
                  {phoneWarning ? (
                    <p className="text-xs text-[#ffd6b8]">{phoneWarning}</p>
                  ) : null}
                </div>

                <Button
                  type="submit"
                  size="lg"
                  className="h-11 w-full rounded-xl bg-[#2b0402] text-white hover:bg-[#220302]"
                  disabled={isLoading}
                >
                  {isLoading ? "Memproses..." : "Daftar Sekarang"}
                </Button>

                <div className="text-center text-sm text-white/72">
                  Sudah punya akun?{" "}
                  <Link
                    href="/login"
                    className="font-semibold text-[#fff0c4] underline underline-offset-4 hover:text-white"
                  >
                    Masuk di sini
                  </Link>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
        </div>
      </section>
    </main>
  );
}
