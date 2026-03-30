'use client';

import { useEffect, useMemo, useState } from 'react';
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

export default function BarangAdminPage() {
  const PAGE_SIZE = 5;
  const [statusFilter, setStatusFilter] = useState('aktif');
  const [currentPage, setCurrentPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [barang, setBarang] = useState([]);
  const [lelangMap, setLelangMap] = useState({});
  const [editingId, setEditingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [selectedImageName, setSelectedImageName] = useState('');
  const [form, setForm] = useState({
    nama_barang: '',
    tanggal: new Date().toISOString().slice(0, 10),
    harga_awal: '',
    deskripsi_barang: '',
    foto_barang: '',
  });

  useEffect(() => {
    fetchBarang();
  }, []);

  const fetchBarang = async () => {
    setIsLoading(true);

    try {
      const [{ data: barangData }, { data: lelangData }] = await Promise.all([
        supabase
          .from('tb_barang')
          .select('id_barang, nama_barang, tanggal, harga_awal, deskripsi_barang, foto_barang')
          .order('tanggal', { ascending: false }),
        supabase.from('tb_lelang').select('id_barang, status, tgl_lelang').order('tgl_lelang', { ascending: false }),
      ]);

      const groupedLelang = {};
      (lelangData || []).forEach((item) => {
        if (!groupedLelang[item.id_barang]) {
          groupedLelang[item.id_barang] = item.status;
        }
      });

      setLelangMap(groupedLelang);
      setBarang(barangData || []);
    } catch (error) {
      console.error('Gagal mengambil data barang:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const summary = useMemo(() => {
    const total = barang.length;
    const tertinggi = barang.reduce((max, item) => Math.max(max, Number(item.harga_awal) || 0), 0);
    return { total, tertinggi };
  }, [barang]);

  const filteredBarang = useMemo(() => {
    return barang.filter((item) => {
      const status = lelangMap[item.id_barang] || 'belum';
      if (statusFilter === 'aktif') return status === 'dibuka' || status === 'belum';
      if (statusFilter === 'semua') return true;
      return status === statusFilter;
    });
  }, [barang, lelangMap, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredBarang.length / PAGE_SIZE));

  const paginatedBarang = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredBarang.slice(start, start + PAGE_SIZE);
  }, [currentPage, filteredBarang]);

  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const resetForm = () => {
    setEditingId(null);
    setSelectedImageName('');
    setForm({
      nama_barang: '',
      tanggal: new Date().toISOString().slice(0, 10),
      harga_awal: '',
      deskripsi_barang: '',
      foto_barang: '',
    });
  };

  const handleChange = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const handleImageChange = (event) => {
    const file = event.target.files?.[0];

    if (!file) {
      setSelectedImageName('');
      setForm((current) => ({ ...current, foto_barang: '' }));
      return;
    }

    setSelectedImageName(file.name);

    const reader = new FileReader();
    reader.onload = () => {
      setForm((current) => ({
        ...current,
        foto_barang: typeof reader.result === 'string' ? reader.result : '',
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSaving(true);

    try {
      if (editingId && lelangMap[editingId]) {
        return;
      }

      const payload = {
        nama_barang: form.nama_barang,
        tanggal: form.tanggal,
        harga_awal: Number(form.harga_awal) || 0,
        deskripsi_barang: form.deskripsi_barang,
        foto_barang: form.foto_barang,
      };

      if (editingId) {
        await supabase.from('tb_barang').update(payload).eq('id_barang', editingId);
      } else {
        await supabase.from('tb_barang').insert(payload);
      }

      resetForm();
      await fetchBarang();
    } catch (error) {
      console.error('Gagal menyimpan data barang:', error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleEdit = (item) => {
    if (lelangMap[item.id_barang]) return;

    setEditingId(item.id_barang);
    setSelectedImageName(item.foto_barang ? 'Foto saat ini digunakan' : '');
    setForm({
      nama_barang: item.nama_barang || '',
      tanggal: item.tanggal || new Date().toISOString().slice(0, 10),
      harga_awal: String(item.harga_awal || ''),
      deskripsi_barang: item.deskripsi_barang || '',
      foto_barang: item.foto_barang || '',
    });
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    if (lelangMap[deleteTarget.id_barang]) {
      setDeleteTarget(null);
      return;
    }

    try {
      await supabase.from('tb_barang').delete().eq('id_barang', deleteTarget.id_barang);
      if (editingId === deleteTarget.id_barang) resetForm();
      await fetchBarang();
    } catch (error) {
      console.error('Gagal menghapus data barang:', error);
    } finally {
      setDeleteTarget(null);
    }
  };

  return (
    <>
      <Card className="mb-4 border-[#d7b78c] bg-[#f9eab8] py-0 shadow-none">
        <CardContent className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-lg font-bold tracking-tight text-[#7b1209] sm:text-xl">Pendataan Barang</div>
          <Badge className="rounded-md bg-[#6f0d06] px-3 py-1 text-white">Admin Barang</Badge>
        </CardContent>
      </Card>

      <section className="mb-4 grid gap-4 md:grid-cols-2">
        <Card className="border-[#d8bba6] bg-white py-0 shadow-none">
          <CardContent className="px-4 py-4">
            <p className="mb-2 text-sm font-semibold text-[#7b1209]">Total barang</p>
            <strong className="text-3xl font-extrabold text-[#3e0703]">{isLoading ? '...' : summary.total}</strong>
          </CardContent>
        </Card>
        <Card className="border-[#d8bba6] bg-white py-0 shadow-none">
          <CardContent className="px-4 py-4">
            <p className="mb-2 text-sm font-semibold text-[#7b1209]">Harga awal tertinggi</p>
            <strong className="text-3xl font-extrabold text-[#3e0703]">
              Rp {isLoading ? '...' : formatCurrency(summary.tertinggi)}
            </strong>
          </CardContent>
        </Card>
      </section>

      <Card className="mb-4 border-[#d8bba6] bg-white py-0 shadow-none">
        <CardHeader className="border-b border-[#ead9ca] px-4 py-3">
          <CardTitle className="text-sm font-semibold text-[#7b1209]">
            {editingId ? 'Edit Barang' : 'Tambah Barang'}
          </CardTitle>
        </CardHeader>
        <CardContent className="px-4 py-4">
          <form className="grid gap-4 md:grid-cols-2" onSubmit={handleSubmit}>
            <div className="space-y-2">
              <Label htmlFor="nama_barang">Nama Barang</Label>
              <Input
                id="nama_barang"
                value={form.nama_barang}
                onChange={(e) => handleChange('nama_barang', e.target.value)}
                className="border-[#d8bba6]"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="tanggal">Tanggal</Label>
              <Input
                id="tanggal"
                type="date"
                value={form.tanggal}
                onChange={(e) => handleChange('tanggal', e.target.value)}
                className="border-[#d8bba6]"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="harga_awal">Harga Awal</Label>
              <Input
                id="harga_awal"
                type="number"
                value={form.harga_awal}
                onChange={(e) => handleChange('harga_awal', e.target.value)}
                className="border-[#d8bba6]"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="deskripsi_barang">Deskripsi</Label>
              <Input
                id="deskripsi_barang"
                value={form.deskripsi_barang}
                onChange={(e) => handleChange('deskripsi_barang', e.target.value)}
                className="border-[#d8bba6]"
              />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="foto_barang">Foto Barang</Label>
              <input
                id="foto_barang"
                type="file"
                accept="image/*"
                onChange={handleImageChange}
                className="sr-only"
              />
              <Label
                htmlFor="foto_barang"
                className="flex h-10 cursor-pointer items-center justify-center rounded-lg border border-[#d8bba6] bg-white px-4 text-sm font-medium text-[#7b1209] hover:bg-[#fff4e8]"
              >
                Pilih File
              </Label>
              <p className="text-xs text-[#9b6a54]">
                {selectedImageName ? `File dipilih: ${selectedImageName}` : 'Belum ada file dipilih'}
              </p>
              <p className="text-xs text-[#9b6a54]">
                Upload gambar barang agar admin dan peserta bisa melihat bentuk barangnya.
              </p>
            </div>
            <div className="md:col-span-2">
              <div className="overflow-hidden rounded-2xl border border-[#e7d3c3] bg-[#fffaf3]">
                <div className="border-b border-[#ead9ca] bg-[#fff4e8] px-4 py-3">
                  <p className="text-sm font-semibold text-[#7b1209]">Pratinjau Foto Barang</p>
                  <p className="text-xs text-[#9b6a54]">Tampilan ini akan muncul saat data barang disimpan.</p>
                </div>

                <div className="grid gap-4 p-4 md:grid-cols-[220px_1fr]">
                  <div className="overflow-hidden rounded-xl border border-dashed border-[#d8bba6] bg-white">
                    {form.foto_barang ? (
                      <img
                        src={getFotoBarangSrc(form.foto_barang)}
                        alt={form.nama_barang || 'Pratinjau foto barang'}
                        className="h-[220px] w-full object-cover"
                      />
                    ) : (
                      <div className="grid h-[220px] place-items-center bg-[#f8e7b6] px-4 text-center text-sm text-[#9b6a54]">
                        Upload foto agar pratinjau barang tampil di sini
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col justify-between rounded-xl border border-[#ead9ca] bg-white p-4">
                    <div>
                      <p className="mb-1 text-xs font-semibold uppercase tracking-[0.18em] text-[#9b6a54]">
                        Pratinjau Barang
                      </p>
                      <h3 className="text-lg font-bold text-[#3e0703]">
                        {form.nama_barang || 'Nama barang akan tampil di sini'}
                      </h3>
                      <p className="mt-3 text-sm font-medium text-[#7b1209]">
                        Harga awal: Rp {formatCurrency(form.harga_awal)}
                      </p>
                      <p className="mt-2 text-sm text-[#9b6a54]">
                        {form.deskripsi_barang || 'Deskripsi barang akan muncul setelah kamu isi form di atas.'}
                      </p>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <Badge className="rounded-md bg-[#f8e7b6] px-3 py-1 text-[#7b1209] hover:bg-[#f8e7b6]">
                        {form.tanggal ? `Tanggal: ${formatDate(form.tanggal)}` : 'Tanggal belum dipilih'}
                      </Badge>
                      {form.foto_barang ? (
                        <Button
                          type="button"
                          variant="outline"
                          className="border-[#d8bba6] text-[#7b1209]"
                          onClick={() => handleChange('foto_barang', '')}
                        >
                          Hapus Foto
                        </Button>
                      ) : null}
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div className="flex gap-3 md:col-span-2">
              <Button type="submit" className="bg-[#8c1007] text-white hover:bg-[#6f0d06]" disabled={isSaving}>
                {isSaving ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Tambah Barang'}
              </Button>
              <Button type="button" variant="outline" className="border-[#d8bba6]" onClick={resetForm}>
                Atur Ulang
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card className="border-[#d8bba6] bg-white py-0 shadow-none">
        <CardHeader className="border-b border-[#ead9ca] px-4 py-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="text-sm font-semibold text-[#7b1209]">Daftar Barang</CardTitle>
            <div className="flex flex-wrap gap-2">
              {[
                { value: 'aktif', label: 'Dibuka & Belum' },
                { value: 'semua', label: 'Semua' },
                { value: 'belum', label: 'Belum Dilelang' },
                { value: 'dibuka', label: 'Dibuka' },
                { value: 'ditutup', label: 'Ditutup' },
              ].map((filter) => (
                <Button
                  key={filter.value}
                  type="button"
                  variant={statusFilter === filter.value ? 'default' : 'outline'}
                  className={
                    statusFilter === filter.value
                      ? 'bg-[#8c1007] text-white hover:bg-[#6f0d06]'
                      : 'border-[#d8bba6] text-[#7b1209]'
                  }
                  onClick={() => setStatusFilter(filter.value)}
                >
                  {filter.label}
                </Button>
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent className="px-4 py-4">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="text-[#7b1209]">Foto</TableHead>
                <TableHead className="text-[#7b1209]">Nama Barang</TableHead>
                <TableHead className="text-[#7b1209]">Tanggal</TableHead>
                <TableHead className="text-[#7b1209]">Harga Awal</TableHead>
                <TableHead className="text-[#7b1209]">Deskripsi</TableHead>
                <TableHead className="text-[#7b1209]">Status Lelang</TableHead>
                <TableHead className="text-[#7b1209]">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-[#7b1209]">
                    Memuat data...
                  </TableCell>
                </TableRow>
              ) : filteredBarang.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-[#7b1209]">
                    Belum ada data barang.
                  </TableCell>
                </TableRow>
              ) : (
                paginatedBarang.map((item) => (
                  <TableRow key={item.id_barang}>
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
                    <TableCell className="text-[#7b1209]">{formatDate(item.tanggal)}</TableCell>
                    <TableCell className="text-[#7b1209]">Rp {formatCurrency(item.harga_awal)}</TableCell>
                    <TableCell className="max-w-[260px] whitespace-normal text-[#7b1209]">
                      {item.deskripsi_barang || '-'}
                    </TableCell>
                    <TableCell className="text-[#7b1209]">
                      {lelangMap[item.id_barang] ? (
                        <Badge
                          className={
                            lelangMap[item.id_barang] === 'dibuka'
                              ? 'rounded-md bg-[#fff0c4] px-3 py-1 text-[#7b1209] hover:bg-[#fff0c4]'
                              : 'rounded-md bg-[#f0d8d6] px-3 py-1 text-[#8c1007] hover:bg-[#f0d8d6]'
                          }
                        >
                          {lelangMap[item.id_barang]}
                        </Badge>
                      ) : (
                        <Badge className="rounded-md bg-[#eef2f0] px-3 py-1 text-[#55635d] hover:bg-[#eef2f0]">
                          belum
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="w-[180px]">
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          className="border-[#d8bba6] text-[#7b1209]"
                          disabled={!!lelangMap[item.id_barang]}
                          onClick={() => handleEdit(item)}
                        >
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant="destructive"
                          className="bg-[#8c1007] text-white hover:bg-[#6f0d06]"
                          disabled={!!lelangMap[item.id_barang]}
                          onClick={() => setDeleteTarget(item)}
                        >
                          Hapus
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          {filteredBarang.length > PAGE_SIZE ? (
            <div className="mt-4 flex items-center justify-between gap-3">
              <p className="text-sm text-[#9b6a54]">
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

      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus barang?</AlertDialogTitle>
            <AlertDialogDescription>
              Data barang {deleteTarget?.nama_barang ? `"${deleteTarget.nama_barang}"` : 'ini'} akan dihapus dari
              daftar.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              className="bg-[#8c1007] text-white hover:bg-[#6f0d06]"
              onClick={handleDelete}
            >
              Hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
