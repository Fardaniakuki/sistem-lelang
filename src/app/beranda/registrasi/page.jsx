'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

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
  event.currentTarget.setCustomValidity('Kata sandi minimal 6 karakter.');
}

function clearValidationMessage(event) {
  event.currentTarget.setCustomValidity('');
}

function setRequiredValidationMessage(event) {
  event.currentTarget.setCustomValidity('Kolom ini wajib diisi.');
}

export default function RegistrasiAdminPage() {
  const [activeTab, setActiveTab] = useState('petugas');
  const [isLoading, setIsLoading] = useState(true);
  const [petugasPage, setPetugasPage] = useState(1);
  const [masyarakatPage, setMasyarakatPage] = useState(1);
  const [levels, setLevels] = useState([]);
  const [petugas, setPetugas] = useState([]);
  const [masyarakat, setMasyarakat] = useState([]);
  const [isSavingPetugas, setIsSavingPetugas] = useState(false);
  const [isSavingMasyarakat, setIsSavingMasyarakat] = useState(false);
  const [phoneWarning, setPhoneWarning] = useState('');
  const [petugasNameWarning, setPetugasNameWarning] = useState('');
  const [petugasUsernameWarning, setPetugasUsernameWarning] = useState('');
  const [masyarakatUsernameWarning, setMasyarakatUsernameWarning] = useState('');
  const [masyarakatPhoneWarning, setMasyarakatPhoneWarning] = useState('');
  const [showPetugasPassword, setShowPetugasPassword] = useState(false);
  const [showMasyarakatPassword, setShowMasyarakatPassword] = useState(false);
  const [petugasForm, setPetugasForm] = useState({
    nama_petugas: '',
    username: '',
    password: '',
    id_level: '',
  });
  const [masyarakatForm, setMasyarakatForm] = useState({
    nama_lengkap: '',
    username: '',
    password: '',
    telp: '',
  });

  const sanitizePhone = (value) => value.replace(/\D/g, '').slice(0, 15);
  const checkUsernameExists = async (username) => {
    const normalizedUsername = username.trim();
    const [masyarakatResult, petugasResult] = await Promise.all([
      supabase.from('tb_masyarakat').select('id_user').eq('username', normalizedUsername).maybeSingle(),
      supabase.from('tb_petugas').select('id_petugas').eq('username', normalizedUsername).maybeSingle(),
    ]);

    if (masyarakatResult.error) throw masyarakatResult.error;
    if (petugasResult.error) throw petugasResult.error;

    return Boolean(masyarakatResult.data || petugasResult.data);
  };
  const checkPetugasNameExists = async (name) => {
    const normalizedName = name.trim();
    const { data, error } = await supabase
      .from('tb_petugas')
      .select('id_petugas')
      .eq('nama_petugas', normalizedName)
      .maybeSingle();

    if (error) throw error;

    return Boolean(data);
  };

  const fetchData = useCallback(async () => {
    setIsLoading(true);

    try {
      const [levelRows, petugasRows, masyarakatRows] = await Promise.all([
        supabase.from('tb_level').select('id_level, level').order('id_level', { ascending: true }),
        supabase.from('tb_petugas').select('id_petugas, nama_petugas, username, id_level').order('id_petugas', { ascending: false }),
        supabase.from('tb_masyarakat').select('id_user, nama_lengkap, username, telp').order('id_user', { ascending: false }),
      ]);

      setLevels(levelRows.data || []);
      setPetugas(petugasRows.data || []);
      setMasyarakat(masyarakatRows.data || []);
      const defaultPetugasLevel =
        levelRows.data?.find((level) => String(level.level).toLowerCase() !== 'administrator') ||
        levelRows.data?.[0];
      if (!petugasForm.id_level && defaultPetugasLevel?.id_level) {
        setPetugasForm((current) => ({ ...current, id_level: String(defaultPetugasLevel.id_level) }));
      }
    } catch (error) {
      console.error('Gagal mengambil data registrasi:', error);
    } finally {
      setIsLoading(false);
    }
  }, [petugasForm.id_level]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handlePetugasChange = (field, value) => {
    if (field === 'nama_petugas') {
      setPetugasNameWarning('');
    }
    if (field === 'username') {
      setPetugasUsernameWarning('');
    }
    setPetugasForm((current) => ({ ...current, [field]: value }));
  };

  const handleMasyarakatChange = (field, value) => {
    if (field === 'telp') {
      setPhoneWarning(/\D/.test(value) ? 'Nomor telepon hanya boleh diisi angka.' : '');
      setMasyarakatPhoneWarning('');
    }
    if (field === 'username') {
      setMasyarakatUsernameWarning('');
    }

    setMasyarakatForm((current) => ({
      ...current,
      [field]: field === 'telp' ? sanitizePhone(value) : value,
    }));
  };

  const handleCreatePetugas = async (e) => {
    e.preventDefault();
    setIsSavingPetugas(true);

    try {
      if (await checkPetugasNameExists(petugasForm.nama_petugas)) {
        setPetugasNameWarning('Nama petugas sudah digunakan.');
        return;
      }

      if (await checkUsernameExists(petugasForm.username)) {
        setPetugasUsernameWarning('Nama pengguna sudah digunakan.');
        return;
      }

      await supabase.from('tb_petugas').insert({
        nama_petugas: petugasForm.nama_petugas.trim(),
        username: petugasForm.username.trim(),
        password: petugasForm.password,
        id_level: Number(petugasForm.id_level),
      });

      setPetugasForm({
        nama_petugas: '',
        username: '',
        password: '',
        id_level: petugasForm.id_level,
      });
      setShowPetugasPassword(false);
      await fetchData();
    } catch (error) {
      console.error('Gagal menambah petugas:', error);
    } finally {
      setIsSavingPetugas(false);
    }
  };

  const handleCreateMasyarakat = async (e) => {
    e.preventDefault();
    setIsSavingMasyarakat(true);

    try {
      if (masyarakatForm.telp.length < 10 || masyarakatForm.telp.length > 15) {
        setMasyarakatPhoneWarning('Nomor telepon harus terdiri dari 10 sampai 15 angka.');
        return;
      }

      if (await checkUsernameExists(masyarakatForm.username)) {
        setMasyarakatUsernameWarning('Nama pengguna sudah digunakan.');
        return;
      }

      await supabase.from('tb_masyarakat').insert({
        nama_lengkap: masyarakatForm.nama_lengkap,
        username: masyarakatForm.username.trim(),
        password: masyarakatForm.password,
        telp: masyarakatForm.telp,
      });

      setMasyarakatForm({
        nama_lengkap: '',
        username: '',
        password: '',
        telp: '',
      });
      setShowMasyarakatPassword(false);
      await fetchData();
    } catch (error) {
      console.error('Gagal menambah masyarakat:', error);
    } finally {
      setIsSavingMasyarakat(false);
    }
  };

  const getLevelName = (idLevel) => {
    return levels.find((item) => item.id_level === idLevel)?.level || '-';
  };

  const itemsPerPage = 5;
  const totalPetugasPages = Math.max(1, Math.ceil(petugas.length / itemsPerPage));
  const totalMasyarakatPages = Math.max(1, Math.ceil(masyarakat.length / itemsPerPage));
  const visiblePetugas = petugas.slice((petugasPage - 1) * itemsPerPage, petugasPage * itemsPerPage);
  const visibleMasyarakat = masyarakat.slice((masyarakatPage - 1) * itemsPerPage, masyarakatPage * itemsPerPage);

  const changePetugasPage = (direction) => {
    setPetugasPage((current) => Math.min(totalPetugasPages, Math.max(1, current + direction)));
  };

  const changeMasyarakatPage = (direction) => {
    setMasyarakatPage((current) => Math.min(totalMasyarakatPages, Math.max(1, current + direction)));
  };

  return (
    <>
      <Card className="mb-4 border-[#d7b78c] bg-[#f9eab8] py-0 shadow-none">
        <CardContent className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-lg font-bold tracking-tight text-[#7b1209] sm:text-xl">Registrasi Admin</div>
        </CardContent>
      </Card>

      <section className="mb-4 grid gap-4 xl:grid-cols-2">
        <div className="xl:col-span-2">
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              onClick={() => setActiveTab('petugas')}
              className={
                activeTab === 'petugas'
                  ? 'bg-[#8c1007] text-white hover:bg-[#6f0d06]'
                  : 'border border-[#d8bba6] bg-white text-[#7b1209] hover:bg-[#fff4e8]'
              }
            >
              Registrasi Petugas
            </Button>
            <Button
              type="button"
              onClick={() => setActiveTab('masyarakat')}
              className={
                activeTab === 'masyarakat'
                  ? 'bg-[#8c1007] text-white hover:bg-[#6f0d06]'
                  : 'border border-[#d8bba6] bg-white text-[#7b1209] hover:bg-[#fff4e8]'
              }
            >
              Registrasi Masyarakat
            </Button>
          </div>
        </div>

        {activeTab === 'petugas' ? (
          <>
            <Card className="border-[#d8bba6] bg-white py-0 shadow-none">
              <CardHeader className="border-b border-[#ead9ca] px-4 py-3">
                <CardTitle className="text-sm font-semibold text-[#7b1209]">Registrasi Petugas</CardTitle>
              </CardHeader>
              <CardContent className="px-4 py-4">
                <form className="grid gap-4" onSubmit={handleCreatePetugas}>
                  <div className="space-y-2">
                    <Label htmlFor="nama_petugas">Nama Petugas</Label>
                    <Input id="nama_petugas" value={petugasForm.nama_petugas} onChange={(e) => handlePetugasChange('nama_petugas', e.target.value)} onInvalid={setRequiredValidationMessage} onInput={clearValidationMessage} placeholder="Masukkan nama petugas" className="border-[#d8bba6]" minLength={3} required />
                    {petugasNameWarning ? (
                      <p className="text-xs text-[#8c1007]">{petugasNameWarning}</p>
                    ) : null}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="username_petugas">Nama Pengguna</Label>
                    <Input id="username_petugas" value={petugasForm.username} onChange={(e) => handlePetugasChange('username', e.target.value)} onInvalid={setRequiredValidationMessage} onInput={clearValidationMessage} placeholder="Masukkan nama pengguna" className="border-[#d8bba6]" minLength={4} required />
                    {petugasUsernameWarning ? (
                      <p className="text-xs text-[#8c1007]">{petugasUsernameWarning}</p>
                    ) : null}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="password_petugas">Kata Sandi</Label>
                    <div className="relative">
                      <Input
                        id="password_petugas"
                        type={showPetugasPassword ? 'text' : 'password'}
                        value={petugasForm.password}
                        onChange={(e) => handlePetugasChange('password', e.target.value)}
                        onInvalid={(event) => {
                          if (event.currentTarget.validity.valueMissing) {
                            setRequiredValidationMessage(event);
                            return;
                          }
                          setPasswordValidationMessage(event);
                        }}
                        onInput={clearValidationMessage}
                        placeholder="Masukkan kata sandi"
                        className="border-[#d8bba6] pr-12"
                        minLength={6}
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPetugasPassword((value) => !value)}
                        className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-[#7b1209] transition hover:text-[#8c1007]"
                        aria-label={showPetugasPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                      >
                        {showPetugasPassword ? <EyeIcon className="size-4" /> : <EyeOffIcon className="size-4" />}
                      </button>
                    </div>
                  </div>
                  <Button type="submit" className="bg-[#8c1007] text-white hover:bg-[#6f0d06]" disabled={isSavingPetugas}>
                    {isSavingPetugas ? 'Menyimpan...' : 'Tambah Petugas'}
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card className="border-[#d8bba6] bg-white py-0 shadow-none">
              <CardHeader className="border-b border-[#ead9ca] px-4 py-3">
                <CardTitle className="text-sm font-semibold text-[#7b1209]">Daftar Petugas</CardTitle>
              </CardHeader>
              <CardContent className="px-4 py-4">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="text-[#7b1209]">Nama</TableHead>
                      <TableHead className="text-[#7b1209]">Nama Pengguna</TableHead>
                      <TableHead className="text-[#7b1209]">Peran</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isLoading ? (
                      <TableRow>
                        <TableCell colSpan={3} className="text-center text-[#7b1209]">
                          Memuat data...
                        </TableCell>
                      </TableRow>
                    ) : petugas.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={3} className="text-center text-[#7b1209]">
                          Belum ada petugas.
                        </TableCell>
                      </TableRow>
                    ) : (
                      visiblePetugas.map((item) => (
                        <TableRow key={item.id_petugas}>
                          <TableCell className="font-medium text-[#3e0703]">{item.nama_petugas}</TableCell>
                          <TableCell className="text-[#7b1209]">{item.username}</TableCell>
                          <TableCell className="text-[#7b1209]">{getLevelName(item.id_level)}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
                {petugas.length > itemsPerPage ? (
                  <div className="mt-4 flex items-center justify-between">
                    <p className="text-xs text-[#9b6a54]">
                      Halaman {petugasPage} dari {totalPetugasPages}
                    </p>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        className="border-[#d8bba6] text-[#7b1209]"
                        disabled={petugasPage === 1}
                        onClick={() => changePetugasPage(-1)}
                      >
                        Sebelumnya
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        className="border-[#d8bba6] text-[#7b1209]"
                        disabled={petugasPage === totalPetugasPages}
                        onClick={() => changePetugasPage(1)}
                      >
                        Berikutnya
                      </Button>
                    </div>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </>
        ) : (
          <>
            <Card className="border-[#d8bba6] bg-white py-0 shadow-none">
              <CardHeader className="border-b border-[#ead9ca] px-4 py-3">
                <CardTitle className="text-sm font-semibold text-[#7b1209]">Registrasi Masyarakat</CardTitle>
              </CardHeader>
              <CardContent className="px-4 py-4">
                <form className="grid gap-4" onSubmit={handleCreateMasyarakat}>
                  <div className="space-y-2">
                    <Label htmlFor="nama_lengkap">Nama Lengkap</Label>
                    <Input id="nama_lengkap" value={masyarakatForm.nama_lengkap} onChange={(e) => handleMasyarakatChange('nama_lengkap', e.target.value)} onInvalid={setRequiredValidationMessage} onInput={clearValidationMessage} className="border-[#d8bba6]" minLength={3} required />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="username_masyarakat">Nama Pengguna</Label>
                    <Input id="username_masyarakat" value={masyarakatForm.username} onChange={(e) => handleMasyarakatChange('username', e.target.value)} onInvalid={setRequiredValidationMessage} onInput={clearValidationMessage} className="border-[#d8bba6]" minLength={4} required />
                    {masyarakatUsernameWarning ? (
                      <p className="text-xs text-[#8c1007]">{masyarakatUsernameWarning}</p>
                    ) : null}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="password_masyarakat">Kata Sandi</Label>
                    <div className="relative">
                      <Input
                        id="password_masyarakat"
                        type={showMasyarakatPassword ? 'text' : 'password'}
                        value={masyarakatForm.password}
                        onChange={(e) => handleMasyarakatChange('password', e.target.value)}
                        onInvalid={(event) => {
                          if (event.currentTarget.validity.valueMissing) {
                            setRequiredValidationMessage(event);
                            return;
                          }
                          setPasswordValidationMessage(event);
                        }}
                        onInput={clearValidationMessage}
                        className="border-[#d8bba6] pr-12"
                        minLength={6}
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowMasyarakatPassword((value) => !value)}
                        className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-[#7b1209] transition hover:text-[#8c1007]"
                        aria-label={showMasyarakatPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                      >
                        {showMasyarakatPassword ? <EyeIcon className="size-4" /> : <EyeOffIcon className="size-4" />}
                      </button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="telp">Nomor Telepon</Label>
                    <Input id="telp" value={masyarakatForm.telp} onChange={(e) => handleMasyarakatChange('telp', e.target.value)} onInvalid={setRequiredValidationMessage} onInput={clearValidationMessage} className="border-[#d8bba6]" inputMode="numeric" pattern="[0-9]{10,15}" minLength={10} maxLength={15} required />
                    {phoneWarning ? (
                      <p className="text-xs text-[#8c1007]">{phoneWarning}</p>
                    ) : null}
                    {masyarakatPhoneWarning ? (
                      <p className="text-xs text-[#8c1007]">{masyarakatPhoneWarning}</p>
                    ) : null}
                  </div>
                  <Button
                    type="submit"
                    className="bg-[#8c1007] text-white hover:bg-[#6f0d06]"
                    disabled={isSavingMasyarakat}
                  >
                    {isSavingMasyarakat ? 'Menyimpan...' : 'Tambah Masyarakat'}
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card className="border-[#d8bba6] bg-white py-0 shadow-none">
              <CardHeader className="border-b border-[#ead9ca] px-4 py-3">
                <CardTitle className="text-sm font-semibold text-[#7b1209]">Daftar Masyarakat</CardTitle>
              </CardHeader>
              <CardContent className="px-4 py-4">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="text-[#7b1209]">Nama</TableHead>
                      <TableHead className="text-[#7b1209]">Nama Pengguna</TableHead>
                      <TableHead className="text-[#7b1209]">Nomor Telepon</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isLoading ? (
                      <TableRow>
                        <TableCell colSpan={3} className="text-center text-[#7b1209]">
                          Memuat data...
                        </TableCell>
                      </TableRow>
                    ) : masyarakat.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={3} className="text-center text-[#7b1209]">
                          Belum ada masyarakat.
                        </TableCell>
                      </TableRow>
                    ) : (
                      visibleMasyarakat.map((item) => (
                        <TableRow key={item.id_user}>
                          <TableCell className="font-medium text-[#3e0703]">{item.nama_lengkap}</TableCell>
                          <TableCell className="text-[#7b1209]">{item.username}</TableCell>
                          <TableCell className="text-[#7b1209]">{item.telp || '-'}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
                {masyarakat.length > itemsPerPage ? (
                  <div className="mt-4 flex items-center justify-between">
                    <p className="text-xs text-[#9b6a54]">
                      Halaman {masyarakatPage} dari {totalMasyarakatPages}
                    </p>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        className="border-[#d8bba6] text-[#7b1209]"
                        disabled={masyarakatPage === 1}
                        onClick={() => changeMasyarakatPage(-1)}
                      >
                        Sebelumnya
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        className="border-[#d8bba6] text-[#7b1209]"
                        disabled={masyarakatPage === totalMasyarakatPages}
                        onClick={() => changeMasyarakatPage(1)}
                      >
                        Berikutnya
                      </Button>
                    </div>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </>
        )}
      </section>
    </>
  );
}
