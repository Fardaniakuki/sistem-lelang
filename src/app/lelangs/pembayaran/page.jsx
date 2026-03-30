'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getSession } from '@/lib/auth-session';
import { supabase } from '@/lib/supabase';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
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

function getFileSrc(value) {
  if (!value) return '';
  if (
    value.startsWith('data:') ||
    value.startsWith('http://') ||
    value.startsWith('https://') ||
    value.startsWith('/')
  ) {
    return value;
  }
  return '';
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

export default function PembayaranMasyarakatPage() {
  const itemsPerPage = 3;
  const router = useRouter();
  const [session, setSession] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(null);
  const [rows, setRows] = useState([]);
  const [proofValues, setProofValues] = useState({});
  const [proofFileNames, setProofFileNames] = useState({});
  const [selectedPayment, setSelectedPayment] = useState(null);
  const [activeFilter, setActiveFilter] = useState('belum');
  const [currentPage, setCurrentPage] = useState(1);
  const [previewImage, setPreviewImage] = useState('');

  useEffect(() => {
    const currentSession = getSession();
    if (!currentSession || currentSession.role !== 'masyarakat') {
      window.location.replace('/login');
      return;
    }

    setSession(currentSession);
    fetchPembayaran(currentSession.id_user);
  }, [router]);

  const fetchPembayaran = async (idUser) => {
    setIsLoading(true);

    try {
      const [pembayaranData, barangData, rekeningData, lelangData] = await Promise.all([
        supabase
          .from('tb_pembayaran')
          .select(
            'id_pembayaran, id_lelang, id_barang, tgl_pembayaran, jumlah_pembayaran, status, bukti_pembayaran, id_rekening, catatan_verifikasi'
          )
          .eq('id_user', idUser)
          .order('tgl_pembayaran', { ascending: false }),
        supabase.from('tb_barang').select('id_barang, nama_barang, foto_barang'),
        supabase
          .from('tb_rekening')
          .select('id_rekening, id_petugas, nama_bank, nomor_rekening, nama_pemilik, is_aktif'),
        supabase.from('tb_lelang').select('id_lelang, id_petugas'),
      ]);

      const barangMap = new Map((barangData.data || []).map((item) => [item.id_barang, item]));
      const rekeningMap = new Map((rekeningData.data || []).map((item) => [item.id_rekening, item]));
      const lelangMap = new Map((lelangData.data || []).map((item) => [item.id_lelang, item.id_petugas]));
      const rekeningAktifMap = new Map();

      (rekeningData.data || []).forEach((item) => {
        if (item.is_aktif && !rekeningAktifMap.has(item.id_petugas)) {
          rekeningAktifMap.set(item.id_petugas, item);
        }
      });

      setRows(
        (pembayaranData.data || []).map((item) => ({
          ...item,
          nama_barang: barangMap.get(item.id_barang)?.nama_barang || `Barang #${item.id_barang}`,
          foto_barang: barangMap.get(item.id_barang)?.foto_barang || '',
          rekening:
            rekeningMap.get(item.id_rekening) || rekeningAktifMap.get(lelangMap.get(item.id_lelang)) || null,
        }))
      );
    } catch (error) {
      console.error('Gagal mengambil pembayaran masyarakat:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const summary = useMemo(() => {
    return {
      belum: rows.filter((item) => item.status === 'Belum Dibayar' || item.status === 'Ditolak').length,
      menunggu: rows.filter((item) => item.status === 'Menunggu Verifikasi').length,
      sudah: rows.filter((item) => item.status === 'Sudah Dibayar').length,
    };
  }, [rows]);

  const filteredRows = useMemo(() => {
    if (activeFilter === 'sudah') {
      return rows.filter((item) => item.status === 'Sudah Dibayar');
    }

    return rows.filter((item) => item.status !== 'Sudah Dibayar');
  }, [activeFilter, rows]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / itemsPerPage));
  const paginatedRows = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredRows.slice(startIndex, startIndex + itemsPerPage);
  }, [currentPage, filteredRows]);

  useEffect(() => {
    if (rows.length === 0) return;

    const hasBelumDibayar = rows.some((item) => item.status !== 'Sudah Dibayar');
    setActiveFilter(hasBelumDibayar ? 'belum' : 'sudah');
  }, [rows]);

  useEffect(() => {
    setCurrentPage(1);
  }, [activeFilter]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const handleProofChange = (idPembayaran, file) => {
    if (!file) {
      setProofValues((current) => ({ ...current, [idPembayaran]: '' }));
      setProofFileNames((current) => ({ ...current, [idPembayaran]: '' }));
      return;
    }

    setProofFileNames((current) => ({ ...current, [idPembayaran]: file.name }));

    const reader = new FileReader();
    reader.onload = () => {
      setProofValues((current) => ({
        ...current,
        [idPembayaran]: typeof reader.result === 'string' ? reader.result : '',
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleBayar = async (item) => {
    if (!session) return;
    if (!proofValues[item.id_pembayaran]) return;
    if (!item.rekening?.id_rekening) return;

    setIsUpdating(item.id_pembayaran);
    try {
      await supabase
        .from('tb_pembayaran')
        .update({
          status: 'Menunggu Verifikasi',
          tgl_pembayaran: new Date().toISOString().slice(0, 10),
          bukti_pembayaran: proofValues[item.id_pembayaran],
          id_rekening: item.rekening.id_rekening,
          catatan_verifikasi: null,
        })
        .eq('id_pembayaran', item.id_pembayaran);

      await fetchPembayaran(session.id_user);
      setProofFileNames((current) => ({ ...current, [item.id_pembayaran]: '' }));
      setSelectedPayment(null);
      setPreviewImage('');
    } catch (error) {
      console.error('Gagal memperbarui pembayaran:', error);
    } finally {
      setIsUpdating(null);
    }
  };

  const selectedPaymentPreview = selectedPayment
    ? rows.find((item) => item.id_pembayaran === selectedPayment.id_pembayaran) || selectedPayment
    : null;

  return (
    <>
      <Card className="mb-4 border-[#d7b78c] bg-[#f9eab8] py-0 shadow-none">
        <CardContent className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-lg font-bold tracking-tight text-[#7b1209] sm:text-xl">
            Pembayaran Saya{session?.nama ? ` - ${session.nama}` : ''}
          </div>
          <Badge className="rounded-md bg-[#6f0d06] px-3 py-1 text-white">Transfer Manual</Badge>
        </CardContent>
      </Card>

      <section className="mb-4 grid gap-4 md:grid-cols-3">
        <Card className="border-[#d8bba6] bg-white py-0 shadow-none">
          <CardContent className="px-4 py-4">
            <p className="mb-2 text-sm font-semibold text-[#7b1209]">Belum diajukan</p>
            <strong className="text-3xl font-extrabold text-[#3e0703]">{isLoading ? '...' : summary.belum}</strong>
          </CardContent>
        </Card>
        <Card className="border-[#d8bba6] bg-white py-0 shadow-none">
          <CardContent className="px-4 py-4">
            <p className="mb-2 text-sm font-semibold text-[#7b1209]">Menunggu verifikasi</p>
            <strong className="text-3xl font-extrabold text-[#3e0703]">{isLoading ? '...' : summary.menunggu}</strong>
          </CardContent>
        </Card>
        <Card className="border-[#d8bba6] bg-white py-0 shadow-none">
          <CardContent className="px-4 py-4">
            <p className="mb-2 text-sm font-semibold text-[#7b1209]">Sudah dibayar</p>
            <strong className="text-3xl font-extrabold text-[#3e0703]">{isLoading ? '...' : summary.sudah}</strong>
          </CardContent>
        </Card>
      </section>

      <Card className="border-[#d8bba6] bg-white py-0 shadow-none">
        <CardHeader className="border-b border-[#ead9ca] px-4 py-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="text-sm font-semibold text-[#7b1209]">Daftar Pembayaran</CardTitle>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                className={
                  activeFilter === 'belum'
                    ? 'border-[#8c1007] bg-[#8c1007] text-white hover:bg-[#6f0d06] hover:text-white'
                    : 'border-[#d8bba6] text-[#7b1209] hover:bg-[#fff6e5] hover:text-[#7b1209]'
                }
                onClick={() => setActiveFilter('belum')}
              >
                Belum Dibayar
              </Button>
              <Button
                type="button"
                variant="outline"
                className={
                  activeFilter === 'sudah'
                    ? 'border-[#8c1007] bg-[#8c1007] text-white hover:bg-[#6f0d06] hover:text-white'
                    : 'border-[#d8bba6] text-[#7b1209] hover:bg-[#fff6e5] hover:text-[#7b1209]'
                }
                onClick={() => setActiveFilter('sudah')}
              >
                Sudah Dibayar
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="px-4 py-4">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-14 text-[#7b1209]">No</TableHead>
                <TableHead className="text-[#7b1209]">Foto</TableHead>
                <TableHead className="text-[#7b1209]">Barang</TableHead>
                <TableHead className="text-[#7b1209]">Tanggal</TableHead>
                <TableHead className="text-[#7b1209]">Jumlah</TableHead>
                <TableHead className="text-[#7b1209]">Status</TableHead>
                <TableHead className="text-[#7b1209]">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-[#7b1209]">Memuat data...</TableCell>
                </TableRow>
              ) : filteredRows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-[#7b1209]">
                    {activeFilter === 'belum'
                      ? 'Belum ada pembayaran yang perlu diselesaikan.'
                      : 'Belum ada pembayaran yang sudah dibayar.'}
                  </TableCell>
                </TableRow>
              ) : (
                paginatedRows.map((item, index) => (
                  <TableRow key={item.id_pembayaran}>
                    <TableCell className="font-semibold text-[#7b1209]">
                      {(currentPage - 1) * itemsPerPage + index + 1}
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
                    <TableCell className="text-[#7b1209]">{formatDate(item.tgl_pembayaran)}</TableCell>
                    <TableCell className="text-[#7b1209]">Rp {formatCurrency(item.jumlah_pembayaran)}</TableCell>
                    <TableCell className="text-[#7b1209]">
                      <Badge
                        className={
                          item.status === 'Sudah Dibayar'
                            ? 'rounded-md bg-[#f8e7b6] px-3 py-1 text-[#7b1209] hover:bg-[#f8e7b6]'
                            : item.status === 'Menunggu Verifikasi'
                              ? 'rounded-md bg-[#fff0c4] px-3 py-1 text-[#7b1209] hover:bg-[#fff0c4]'
                              : item.status === 'Ditolak'
                                ? 'rounded-md bg-[#f0d8d6] px-3 py-1 text-[#8c1007] hover:bg-[#f0d8d6]'
                                : 'rounded-md bg-[#eef2f0] px-3 py-1 text-[#55635d] hover:bg-[#eef2f0]'
                        }
                      >
                        {item.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Button
                        type="button"
                        variant="outline"
                        className="border-[#d8bba6] text-[#7b1209] hover:bg-[#fff6e5] hover:text-[#7b1209]"
                        onClick={() => setSelectedPayment(item)}
                      >
                        Detail Pembayaran
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>

          {!isLoading && filteredRows.length > 0 ? (
            <div className="mt-4 flex flex-col gap-3 border-t border-[#ead9ca] pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-[#7b1209]">
                Halaman {currentPage} dari {totalPages}
              </p>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="border-[#d8bba6] text-[#7b1209] hover:bg-[#fff6e5] hover:text-[#7b1209]"
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                >
                  Sebelumnya
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="border-[#d8bba6] text-[#7b1209] hover:bg-[#fff6e5] hover:text-[#7b1209]"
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

      <Dialog open={Boolean(selectedPaymentPreview)} onOpenChange={(open) => !open && setSelectedPayment(null)}>
        <DialogContent className="max-w-[calc(100%-2rem)] sm:max-w-4xl gap-0 overflow-hidden border border-[#d8bba6] bg-[#fffaf2] p-0 text-[#3e0703]">
          {selectedPaymentPreview ? (
            <>
              <DialogHeader className="border-b border-[#ead9ca] bg-[#f9eab8] px-6 py-4">
                <DialogTitle className="text-lg font-bold text-[#7b1209]">
                  Detail Pembayaran {selectedPaymentPreview.nama_barang}
                </DialogTitle>
                <DialogDescription className="text-[#7b1209]">
                  Lihat rincian transfer dan ajukan bukti pembayaran dari format ini.
                </DialogDescription>
              </DialogHeader>

              <div className="grid max-h-[80vh] gap-5 overflow-y-auto px-6 py-5 lg:grid-cols-[320px_minmax(0,1fr)]">
                <div className="space-y-4">
                  <div className="overflow-hidden rounded-3xl border border-[#ead9ca] bg-white shadow-sm">
                    {selectedPaymentPreview.foto_barang ? (
                      <img
                        src={getFotoBarangSrc(selectedPaymentPreview.foto_barang)}
                        alt={selectedPaymentPreview.nama_barang}
                        className="h-72 w-full object-cover"
                      />
                    ) : (
                      <div className="grid h-72 w-full place-items-center bg-[#f8e7b6] text-6xl font-bold text-[#7b1209]">
                        {selectedPaymentPreview.nama_barang?.slice(0, 1)?.toUpperCase() || '-'}
                      </div>
                    )}

                    <div className="space-y-3 p-5">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#9b6a54]">Barang Lelang</p>
                        <p className="mt-2 text-xl font-bold text-[#3e0703]">{selectedPaymentPreview.nama_barang}</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Badge
                          className={
                            selectedPaymentPreview.status === 'Sudah Dibayar'
                              ? 'rounded-md bg-[#f8e7b6] px-3 py-1 text-[#7b1209] hover:bg-[#f8e7b6]'
                              : selectedPaymentPreview.status === 'Menunggu Verifikasi'
                                ? 'rounded-md bg-[#fff0c4] px-3 py-1 text-[#7b1209] hover:bg-[#fff0c4]'
                                : selectedPaymentPreview.status === 'Ditolak'
                                  ? 'rounded-md bg-[#f0d8d6] px-3 py-1 text-[#8c1007] hover:bg-[#f0d8d6]'
                                  : 'rounded-md bg-[#eef2f0] px-3 py-1 text-[#55635d] hover:bg-[#eef2f0]'
                          }
                        >
                          {selectedPaymentPreview.status}
                        </Badge>
                        <Badge className="rounded-md bg-[#6f0d06] px-3 py-1 text-white hover:bg-[#6f0d06]">
                          Transfer Manual
                        </Badge>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="grid gap-3 md:grid-cols-2">
                    <div className="rounded-2xl border border-[#ead9ca] bg-white p-4 shadow-sm">
                      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#9b6a54]">Tanggal</p>
                      <p className="mt-2 text-sm font-semibold text-[#3e0703]">
                        {formatDate(selectedPaymentPreview.tgl_pembayaran)}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-[#ead9ca] bg-white p-4 shadow-sm">
                      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#9b6a54]">Total Bayar</p>
                      <p className="mt-2 text-base font-bold text-[#3e0703]">
                        Rp {formatCurrency(selectedPaymentPreview.jumlah_pembayaran)}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#ead9ca] bg-white p-5 shadow-sm">
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#9b6a54]">Rekening Tujuan</p>
                    {selectedPaymentPreview.rekening ? (
                      <div className="mt-4 grid gap-3 md:grid-cols-[1fr_auto] md:items-start">
                        <div className="space-y-2 text-sm text-[#7b1209]">
                          <p className="font-semibold text-[#3e0703]">{selectedPaymentPreview.rekening.nama_bank}</p>
                          <p>a.n. {selectedPaymentPreview.rekening.nama_pemilik}</p>
                        </div>
                        <div className="rounded-2xl bg-[#fff6e5] px-5 py-4 text-base font-bold tracking-[0.18em] text-[#7b1209]">
                          {selectedPaymentPreview.rekening.nomor_rekening}
                        </div>
                      </div>
                    ) : (
                      <p className="mt-3 text-sm text-[#9b6a54]">Petugas belum mengatur rekening tujuan pembayaran.</p>
                    )}
                  </div>

                  {selectedPaymentPreview.status === 'Ditolak' && selectedPaymentPreview.catatan_verifikasi ? (
                    <div className="rounded-2xl border border-[#e8b8b3] bg-[#fff1ef] p-5 shadow-sm">
                      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8c1007]">Catatan Petugas</p>
                      <p className="mt-2 text-sm text-[#8c1007]">{selectedPaymentPreview.catatan_verifikasi}</p>
                    </div>
                  ) : null}

                  <div className="rounded-2xl border border-[#ead9ca] bg-white p-5 shadow-sm">
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#9b6a54]">Bukti Pembayaran</p>

                    {selectedPaymentPreview.status === 'Belum Dibayar' || selectedPaymentPreview.status === 'Ditolak' ? (
                      <div className="mt-3 space-y-3">
                        <input
                          id={`bukti_pembayaran_${selectedPaymentPreview.id_pembayaran}`}
                          type="file"
                          accept="image/*"
                          className="sr-only"
                          onChange={(event) =>
                            handleProofChange(selectedPaymentPreview.id_pembayaran, event.target.files?.[0])
                          }
                        />
                        <label
                          htmlFor={`bukti_pembayaran_${selectedPaymentPreview.id_pembayaran}`}
                          className="flex h-10 cursor-pointer items-center justify-center rounded-lg border border-[#d8bba6] bg-white px-4 text-sm font-medium text-[#7b1209] hover:bg-[#fff4e8]"
                        >
                          Pilih File
                        </label>
                        <p className="text-xs text-[#9b6a54]">
                          {proofFileNames[selectedPaymentPreview.id_pembayaran]
                            ? `File dipilih: ${proofFileNames[selectedPaymentPreview.id_pembayaran]}`
                            : 'Belum ada file dipilih'}
                        </p>

                        {proofValues[selectedPaymentPreview.id_pembayaran] ? (
                          <button
                            type="button"
                            className="inline-flex text-sm font-semibold text-[#7b1209] underline"
                            onClick={() => setPreviewImage(proofValues[selectedPaymentPreview.id_pembayaran])}
                          >
                            Pratinjau bukti baru
                          </button>
                        ) : selectedPaymentPreview.bukti_pembayaran ? (
                          <button
                            type="button"
                            className="inline-flex text-sm font-semibold text-[#7b1209] underline"
                            onClick={() => setPreviewImage(getFileSrc(selectedPaymentPreview.bukti_pembayaran))}
                          >
                            Lihat bukti sebelumnya
                          </button>
                        ) : (
                          <p className="text-sm text-[#9b6a54]">Belum ada bukti yang diunggah.</p>
                        )}

                        <Button
                          type="button"
                          className="w-full bg-[#8c1007] text-white hover:bg-[#6f0d06]"
                          disabled={
                            isUpdating === selectedPaymentPreview.id_pembayaran ||
                            !proofValues[selectedPaymentPreview.id_pembayaran] ||
                            !selectedPaymentPreview.rekening?.id_rekening
                          }
                          onClick={() => handleBayar(selectedPaymentPreview)}
                        >
                          {isUpdating === selectedPaymentPreview.id_pembayaran ? 'Mengirim...' : 'Ajukan Verifikasi'}
                        </Button>
                      </div>
                    ) : selectedPaymentPreview.bukti_pembayaran ? (
                      <div className="mt-3">
                        <button
                          type="button"
                          className="inline-flex text-sm font-semibold text-[#7b1209] underline"
                          onClick={() => setPreviewImage(getFileSrc(selectedPaymentPreview.bukti_pembayaran))}
                        >
                          Lihat bukti pembayaran
                        </button>
                      </div>
                    ) : (
                      <p className="mt-3 text-sm text-[#9b6a54]">Belum ada bukti pembayaran.</p>
                    )}
                  </div>
                </div>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(previewImage)} onOpenChange={(open) => !open && setPreviewImage('')}>
        <DialogContent className="max-w-[calc(100%-2rem)] sm:max-w-3xl gap-0 overflow-hidden border border-[#d8bba6] bg-[#fffaf2] p-0 text-[#3e0703]">
          {previewImage ? (
            <>
              <DialogHeader className="border-b border-[#ead9ca] bg-[#f9eab8] px-6 py-4">
                <DialogTitle className="text-lg font-bold text-[#7b1209]">Pratinjau Bukti Pembayaran</DialogTitle>
                <DialogDescription className="text-[#7b1209]">
                  Bukti pembayaran ditampilkan langsung di format ini.
                </DialogDescription>
              </DialogHeader>
              <div className="bg-[#fffdf8] p-5">
                <img
                  src={previewImage}
                  alt="Pratinjau bukti pembayaran"
                  className="max-h-[75vh] w-full rounded-2xl object-contain"
                />
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
