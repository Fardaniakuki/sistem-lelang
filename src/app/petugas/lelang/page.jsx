'use client';

import { useEffect, useMemo, useState } from 'react';
import { getSession } from '@/lib/auth-session';
import { closeExpiredLelangSessions, formatDateTime } from '@/lib/lelang-utils';
import { supabase } from '@/lib/supabase';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

function formatCurrency(value) {
  return new Intl.NumberFormat('id-ID').format(value || 0);
}

function formatDate(dateString) {
  if (!dateString) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(dateString));
}

function getFotoBarangSrc(value) {
  if (!value) return '';
  if (
    value.startsWith('data:') ||
    value.startsWith('http://') ||
    value.startsWith('https://') ||
    value.startsWith('/')
  ) {
    return value;
  }
  return `/images/${value}`;
}

export default function PetugasLelangPage() {
  const PAGE_SIZE = 3;
  const [session, setSession] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [lelangRows, setLelangRows] = useState([]);
  const [barangOptions, setBarangOptions] = useState([]);
  const [openLelangOptions, setOpenLelangOptions] = useState([]);
  const [dialogState, setDialogState] = useState({
    open: false,
    title: '',
    description: '',
    confirmLabel: 'Lanjutkan',
    canConfirm: false,
    action: null,
  });
  const [form, setForm] = useState({
    id_barang: '',
    tgl_lelang: new Date().toISOString().slice(0, 10),
    batas_lelang: '',
    status: 'dibuka',
  });

  useEffect(() => {
    setSession(getSession());
    fetchData();
  }, []);

  const fetchData = async () => {
    setIsLoading(true);

    try {
      await closeExpiredLelangSessions(supabase);

      const [lelangData, barangData, petugasData, pembayaranData] = await Promise.all([
        supabase
          .from('tb_lelang')
          .select('id_lelang, id_barang, tgl_lelang, batas_lelang, harga_akhir, status, id_petugas, id_user')
          .order('tgl_lelang', { ascending: false }),
        supabase.from('tb_barang').select('id_barang, nama_barang, harga_awal, foto_barang'),
        supabase.from('tb_petugas').select('id_petugas, nama_petugas').order('nama_petugas', { ascending: true }),
        supabase.from('tb_pembayaran').select('id_lelang, status'),
      ]);

      const barangMap = new Map((barangData.data || []).map((item) => [item.id_barang, item]));
      const petugasMap = new Map((petugasData.data || []).map((item) => [item.id_petugas, item.nama_petugas]));
      const pembayaranMap = new Map((pembayaranData.data || []).map((item) => [item.id_lelang, item.status]));
      const barangSudahPernahDilelang = new Set((lelangData.data || []).map((item) => item.id_barang));
      const lelangMerged = (lelangData.data || []).map((item) => ({
        ...item,
        nama_barang: barangMap.get(item.id_barang)?.nama_barang || `Barang #${item.id_barang}`,
        nama_petugas: petugasMap.get(item.id_petugas) || '-',
        harga_awal: Number(barangMap.get(item.id_barang)?.harga_awal) || 0,
        foto_barang: barangMap.get(item.id_barang)?.foto_barang || '',
        status_pembayaran: pembayaranMap.get(item.id_lelang) || null,
      }));

      setBarangOptions(
        (barangData.data || []).filter((item) => !barangSudahPernahDilelang.has(item.id_barang))
      );
      setOpenLelangOptions(lelangMerged.filter((item) => item.status === 'dibuka'));
      setLelangRows(lelangMerged);
    } catch (error) {
      console.error('Gagal mengambil data lelang petugas:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const selectedBarang = useMemo(() => {
    if (form.status === 'ditutup') {
      return openLelangOptions.find((item) => String(item.id_barang) === form.id_barang) || null;
    }

    return barangOptions.find((item) => String(item.id_barang) === form.id_barang) || null;
  }, [barangOptions, form.id_barang, form.status, openLelangOptions]);

  const hargaAwalAktif = useMemo(() => {
    return Number(selectedBarang?.harga_awal) || 0;
  }, [selectedBarang]);

  const namaPetugasAktif = useMemo(() => {
    return session?.nama || '-';
  }, [session]);

  const handleChange = (field, value) => {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  };

  const closeDialog = () => {
    setDialogState({
      open: false,
      title: '',
      description: '',
      confirmLabel: 'Lanjutkan',
      canConfirm: false,
      action: null,
    });
  };

  const executeLelangAction = async () => {
    if (!session?.id_petugas) return;

    setIsSaving(true);

    try {
      if (form.status === 'dibuka') {
        await supabase.from('tb_lelang').insert({
          id_barang: Number(form.id_barang),
          tgl_lelang: form.tgl_lelang,
          batas_lelang: form.batas_lelang || null,
          harga_akhir: hargaAwalAktif,
          id_petugas: Number(session.id_petugas),
          status: 'dibuka',
        });
      } else {
        const lelangAktif = openLelangOptions.find((item) => String(item.id_barang) === form.id_barang);

        if (!lelangAktif?.id_lelang) {
          return;
        }

        if (!lelangAktif.id_user) {
          await supabase.from('tb_lelang').delete().eq('id_lelang', lelangAktif.id_lelang);
          return;
        }

        await supabase.from('tb_lelang').update({ status: 'ditutup' }).eq('id_lelang', lelangAktif.id_lelang);

        const { data: existingPembayaran } = await supabase
          .from('tb_pembayaran')
          .select('id_pembayaran')
          .eq('id_lelang', lelangAktif.id_lelang)
          .maybeSingle();

        const { data: rekeningAktif } = await supabase
          .from('tb_rekening')
          .select('id_rekening')
          .eq('id_petugas', Number(session.id_petugas))
          .eq('is_aktif', true)
          .maybeSingle();

        const payload = {
          id_lelang: lelangAktif.id_lelang,
          id_barang: lelangAktif.id_barang,
          id_user: lelangAktif.id_user,
          jumlah_pembayaran: Number(lelangAktif.harga_akhir) || 0,
          status: 'Belum Dibayar',
          id_rekening: rekeningAktif?.id_rekening || null,
          bukti_pembayaran: null,
          catatan_verifikasi: null,
          verified_by: null,
          verified_at: null,
        };

        if (existingPembayaran) {
          await supabase.from('tb_pembayaran').update(payload).eq('id_pembayaran', existingPembayaran.id_pembayaran);
        } else {
          await supabase.from('tb_pembayaran').insert(payload);
        }
      }
    } catch (error) {
      console.error('Gagal menyimpan lelang petugas:', error);
    } finally {
      setForm({
        id_barang: '',
        tgl_lelang: new Date().toISOString().slice(0, 10),
        batas_lelang: '',
        status: 'dibuka',
      });
      await fetchData();
      setIsSaving(false);
      closeDialog();
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    if (!form.id_barang) {
      setDialogState({
        open: true,
        title: 'Pilih barang terlebih dahulu',
        description:
          form.status === 'dibuka'
            ? 'Pilih barang yang akan dibuka sesi lelangnya.'
            : 'Pilih sesi lelang aktif yang akan ditutup.',
        confirmLabel: 'Tutup',
        canConfirm: false,
        action: null,
      });
      return;
    }

    if (form.status === 'dibuka' && !form.batas_lelang) {
      setDialogState({
        open: true,
        title: 'Tenggat lelang wajib diisi',
        description: 'Isi tenggat tutup otomatis agar sistem bisa menutup lelang sesuai waktu yang kamu tentukan.',
        confirmLabel: 'Tutup',
        canConfirm: false,
        action: null,
      });
      return;
    }

    if (form.status === 'ditutup') {
      const lelangAktif = openLelangOptions.find((item) => String(item.id_barang) === form.id_barang);

      if (!lelangAktif) {
        setDialogState({
          open: true,
          title: 'Sesi lelang tidak ditemukan',
          description: 'Pilih sesi lelang aktif yang valid untuk ditutup.',
          confirmLabel: 'Tutup',
          canConfirm: false,
          action: null,
        });
        return;
      }

      setDialogState({
        open: true,
        title: 'Tutup sesi lelang?',
        description: lelangAktif.id_user
          ? `Lelang untuk "${lelangAktif.nama_barang}" akan ditutup dan pembayaran pemenang akan dibuat otomatis.`
          : `Lelang untuk "${lelangAktif.nama_barang}" belum ada penawar. Jika ditutup sekarang, sesi lelang akan dihapus dan barang kembali menjadi belum dilelang.`,
        confirmLabel: 'Tutup Sesi',
        canConfirm: true,
        action: executeLelangAction,
      });
      return;
    }

    setDialogState({
      open: true,
      title: 'Buka sesi lelang?',
      description: `Sesi lelang untuk "${selectedBarang?.nama_barang || 'barang ini'}" akan dibuka sampai ${formatDateTime(form.batas_lelang)}.`,
      confirmLabel: 'Buka Sesi',
      canConfirm: true,
      action: executeLelangAction,
    });
  };

  const ringkasan = useMemo(() => {
    return {
      dibuka: lelangRows.filter((item) => item.status === 'dibuka').length,
      ditutup: lelangRows.filter((item) => item.status === 'ditutup').length,
    };
  }, [lelangRows]);

  const visibleLelangRows = useMemo(() => {
    return lelangRows.filter((item) => item.status === 'dibuka' && item.status_pembayaran !== 'Sudah Dibayar');
  }, [lelangRows]);

  const totalPages = Math.max(1, Math.ceil(visibleLelangRows.length / PAGE_SIZE));
  const paginatedLelangRows = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return visibleLelangRows.slice(start, start + PAGE_SIZE);
  }, [currentPage, visibleLelangRows]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  return (
    <>
      <Card className="mb-4 border-[#d7b78c] bg-[#f9eab8] py-0 shadow-none">
        <CardContent className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-lg font-bold tracking-tight text-[#7b1209] sm:text-xl">Kelola Lelang</div>
          <Badge className="rounded-md bg-[#6f0d06] px-3 py-1 text-white">Buka & Tutup Lelang</Badge>
        </CardContent>
      </Card>

      <section className="mb-4 grid gap-4 md:grid-cols-2">
        <Card className="border-[#d8bba6] bg-white py-0 shadow-none">
          <CardContent className="px-4 py-4">
            <p className="mb-2 text-sm font-semibold text-[#7b1209]">Lelang dibuka</p>
            <strong className="text-3xl font-extrabold text-[#3e0703]">{isLoading ? '...' : ringkasan.dibuka}</strong>
          </CardContent>
        </Card>
        <Card className="border-[#d8bba6] bg-white py-0 shadow-none">
          <CardContent className="px-4 py-4">
            <p className="mb-2 text-sm font-semibold text-[#7b1209]">Lelang ditutup</p>
            <strong className="text-3xl font-extrabold text-[#3e0703]">{isLoading ? '...' : ringkasan.ditutup}</strong>
          </CardContent>
        </Card>
      </section>

      <Card className="mb-4 border-[#d8bba6] bg-white py-0 shadow-none">
        <CardHeader className="border-b border-[#ead9ca] px-4 py-3">
          <CardTitle className="text-sm font-semibold text-[#7b1209]">Kelola Sesi Lelang</CardTitle>
        </CardHeader>
        <CardContent className="px-4 py-4">
          <form className="grid gap-4 md:grid-cols-2" onSubmit={handleSubmit}>
            <div className="space-y-2">
              <Label htmlFor="id_barang">Barang</Label>
              <select
                id="id_barang"
                value={form.id_barang}
                onChange={(event) => handleChange('id_barang', event.target.value)}
                className="flex h-10 w-full rounded-md border border-[#d8bba6] bg-background px-3 py-2 text-sm"
                required
              >
                <option value="">{form.status === 'dibuka' ? 'Pilih barang' : 'Pilih sesi lelang aktif'}</option>
                {(form.status === 'dibuka' ? barangOptions : openLelangOptions).map((item) => (
                  <option key={item.id_barang} value={item.id_barang}>
                    {item.nama_barang}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="tgl_lelang">Tanggal Lelang</Label>
              <Input id="tgl_lelang" type="date" value={form.tgl_lelang} onChange={(event) => handleChange('tgl_lelang', event.target.value)} className="border-[#d8bba6]" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="batas_lelang">Tenggat Tutup Otomatis</Label>
              <Input
                id="batas_lelang"
                type="datetime-local"
                value={form.batas_lelang}
                onChange={(event) => handleChange('batas_lelang', event.target.value)}
                className="border-[#d8bba6]"
                disabled={form.status === 'ditutup'}
                required={form.status === 'dibuka'}
              />
            </div>
            <div className="space-y-2">
              <Label>Petugas Aktif</Label>
              <div className="flex h-10 items-center rounded-md border border-[#d8bba6] bg-[#fffaf3] px-3 text-sm text-[#7b1209]">
                {namaPetugasAktif}
              </div>
            </div>
            <div className="space-y-2">
              <Label>Harga Awal Otomatis</Label>
              <div className="flex h-10 items-center rounded-md border border-[#d8bba6] bg-[#fffaf3] px-3 text-sm text-[#7b1209]">
                {selectedBarang ? `Rp ${formatCurrency(hargaAwalAktif)}` : 'Pilih barang terlebih dahulu'}
              </div>
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="status">Status</Label>
              <select
                id="status"
                value={form.status}
                onChange={(event) => {
                  handleChange('status', event.target.value);
                  handleChange('id_barang', '');
                }}
                className="flex h-10 w-full rounded-md border border-[#d8bba6] bg-background px-3 py-2 text-sm"
              >
                <option value="dibuka">Buka sesi lelang</option>
                <option value="ditutup">Tutup sesi lelang</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <Button type="submit" className="bg-[#8c1007] text-white hover:bg-[#6f0d06]" disabled={isSaving}>
                {isSaving ? 'Menyimpan...' : form.status === 'dibuka' ? 'Buka Sesi Lelang' : 'Tutup Sesi Lelang'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card className="border-[#d8bba6] bg-white py-0 shadow-none">
        <CardHeader className="border-b border-[#ead9ca] px-4 py-3">
          <CardTitle className="text-sm font-semibold text-[#7b1209]">Daftar Sesi Lelang</CardTitle>
        </CardHeader>
        <CardContent className="px-4 py-4">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-14 text-[#7b1209]">No</TableHead>
                <TableHead className="text-[#7b1209]">Foto</TableHead>
                <TableHead className="text-[#7b1209]">Barang</TableHead>
                <TableHead className="text-[#7b1209]">Tanggal</TableHead>
                <TableHead className="text-[#7b1209]">Batas Lelang</TableHead>
                <TableHead className="text-[#7b1209]">Petugas</TableHead>
                <TableHead className="text-[#7b1209]">Status</TableHead>
                <TableHead className="text-[#7b1209]">Harga Akhir</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center text-[#7b1209]">Memuat data...</TableCell>
                </TableRow>
              ) : visibleLelangRows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center text-[#7b1209]">Belum ada sesi lelang.</TableCell>
                </TableRow>
              ) : (
                paginatedLelangRows.map((item, index) => (
                  <TableRow key={item.id_lelang}>
                    <TableCell className="font-semibold text-[#7b1209]">
                      {(currentPage - 1) * PAGE_SIZE + index + 1}
                    </TableCell>
                    <TableCell>
                      {item.foto_barang ? (
                        <img
                          src={getFotoBarangSrc(item.foto_barang)}
                          alt={item.nama_barang}
                          className="h-14 w-14 rounded-lg object-cover"
                        />
                      ) : (
                        <div className="grid h-14 w-14 place-items-center rounded-lg bg-[#f8e7b6] text-xs font-semibold text-[#7b1209]">
                          {item.nama_barang?.slice(0, 1)?.toUpperCase() || '-'}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="font-medium text-[#3e0703]">{item.nama_barang}</TableCell>
                    <TableCell className="text-[#7b1209]">{formatDate(item.tgl_lelang)}</TableCell>
                    <TableCell className="text-[#7b1209]">{formatDateTime(item.batas_lelang)}</TableCell>
                    <TableCell className="text-[#7b1209]">{item.nama_petugas}</TableCell>
                    <TableCell className="text-[#7b1209]">{item.status}</TableCell>
                    <TableCell className="text-[#7b1209]">Rp {formatCurrency(item.harga_akhir)}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          {!isLoading && visibleLelangRows.length > 0 ? (
            <div className="mt-4 flex flex-col gap-3 border-t border-[#ead9ca] pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-[#7b1209]">
                Halaman {currentPage} dari {totalPages}
              </p>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="border-[#d8bba6] text-[#7b1209]"
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                >
                  Sebelumnya
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="border-[#d8bba6] text-[#7b1209]"
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
                >
                  Berikutnya
                </Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <AlertDialog open={dialogState.open} onOpenChange={(open) => !open && closeDialog()}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{dialogState.title}</AlertDialogTitle>
            <AlertDialogDescription>{dialogState.description}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            {dialogState.canConfirm ? (
              <AlertDialogAction
                className="bg-[#8c1007] text-white hover:bg-[#6f0d06]"
                onClick={() => dialogState.action?.()}
              >
                {isSaving ? 'Memproses...' : dialogState.confirmLabel}
              </AlertDialogAction>
            ) : null}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
