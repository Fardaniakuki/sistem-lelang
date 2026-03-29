'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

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
      if (!petugasForm.id_level && levelRows.data?.[0]?.id_level) {
        setPetugasForm((current) => ({ ...current, id_level: String(levelRows.data[0].id_level) }));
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
    setPetugasForm((current) => ({ ...current, [field]: value }));
  };

  const handleMasyarakatChange = (field, value) => {
    setMasyarakatForm((current) => ({ ...current, [field]: value }));
  };

  const handleCreatePetugas = async (e) => {
    e.preventDefault();
    setIsSavingPetugas(true);

    try {
      await supabase.from('tb_petugas').insert({
        nama_petugas: petugasForm.nama_petugas,
        username: petugasForm.username,
        password: petugasForm.password,
        id_level: Number(petugasForm.id_level),
      });

      setPetugasForm({
        nama_petugas: '',
        username: '',
        password: '',
        id_level: petugasForm.id_level,
      });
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
      await supabase.from('tb_masyarakat').insert({
        nama_lengkap: masyarakatForm.nama_lengkap,
        username: masyarakatForm.username,
        password: masyarakatForm.password,
        telp: masyarakatForm.telp,
      });

      setMasyarakatForm({
        nama_lengkap: '',
        username: '',
        password: '',
        telp: '',
      });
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
          <div className="text-sm font-semibold text-[#7b1209]">Registrasi Admin</div>
          <Badge className="rounded-md bg-[#6f0d06] px-3 py-1 text-white">Kelola Akun</Badge>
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
                    <Input id="nama_petugas" value={petugasForm.nama_petugas} onChange={(e) => handlePetugasChange('nama_petugas', e.target.value)} className="border-[#d8bba6]" minLength={3} required />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="username_petugas">Nama Pengguna</Label>
                    <Input id="username_petugas" value={petugasForm.username} onChange={(e) => handlePetugasChange('username', e.target.value)} className="border-[#d8bba6]" minLength={4} required />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="password_petugas">Kata Sandi</Label>
                    <Input id="password_petugas" type="password" value={petugasForm.password} onChange={(e) => handlePetugasChange('password', e.target.value)} className="border-[#d8bba6]" minLength={6} required />
                  </div>
                  <div className="space-y-2">
                    <Label>Peran Akun</Label>
                    <div className="flex flex-wrap gap-2">
                      {levels.map((level) => (
                        <Button
                          key={level.id_level}
                          type="button"
                          variant={String(level.id_level) === petugasForm.id_level ? 'default' : 'outline'}
                          className={
                            String(level.id_level) === petugasForm.id_level
                              ? 'bg-[#8c1007] text-white hover:bg-[#6f0d06]'
                              : 'border-[#d8bba6] text-[#7b1209]'
                          }
                          onClick={() => handlePetugasChange('id_level', String(level.id_level))}
                        >
                          {level.level}
                        </Button>
                      ))}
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
                    <Input id="nama_lengkap" value={masyarakatForm.nama_lengkap} onChange={(e) => handleMasyarakatChange('nama_lengkap', e.target.value)} className="border-[#d8bba6]" minLength={3} required />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="username_masyarakat">Nama Pengguna</Label>
                    <Input id="username_masyarakat" value={masyarakatForm.username} onChange={(e) => handleMasyarakatChange('username', e.target.value)} className="border-[#d8bba6]" minLength={4} required />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="password_masyarakat">Kata Sandi</Label>
                    <Input id="password_masyarakat" type="password" value={masyarakatForm.password} onChange={(e) => handleMasyarakatChange('password', e.target.value)} className="border-[#d8bba6]" minLength={6} required />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="telp">Nomor Telepon</Label>
                    <Input id="telp" value={masyarakatForm.telp} onChange={(e) => handleMasyarakatChange('telp', e.target.value)} className="border-[#d8bba6]" minLength={10} required />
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
