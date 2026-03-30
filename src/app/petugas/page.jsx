'use client';

import { useEffect, useMemo, useState } from 'react';
import { getSession } from '@/lib/auth-session';
import { closeExpiredLelangSessions, formatDateTime } from '@/lib/lelang-utils';
import { supabase } from '@/lib/supabase';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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

export default function PetugasDashboardPage() {
  const PAGE_SIZE = 3;
  const [namaPetugas, setNamaPetugas] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [stats, setStats] = useState({
    barang: 0,
    lelangDibuka: 0,
    pembayaranMenunggu: 0,
    pembayaranSukses: 0,
  });
  const [recentLelang, setRecentLelang] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    const currentSession = getSession();
    setNamaPetugas(currentSession?.nama || '');
    fetchDashboard();
  }, []);

  const fetchDashboard = async () => {
    setIsLoading(true);

    try {
      await closeExpiredLelangSessions(supabase);

      const [barangCount, dibukaCount, menungguCount, suksesCount, lelangData, barangData] = await Promise.all([
        supabase.from('tb_barang').select('*', { count: 'exact', head: true }),
        supabase.from('tb_lelang').select('*', { count: 'exact', head: true }).eq('status', 'dibuka'),
        supabase
          .from('tb_pembayaran')
          .select('*', { count: 'exact', head: true })
          .eq('status', 'Menunggu Verifikasi'),
        supabase.from('tb_pembayaran').select('*', { count: 'exact', head: true }).eq('status', 'Sudah Dibayar'),
        supabase
          .from('tb_lelang')
          .select('id_lelang, id_barang, tgl_lelang, batas_lelang, harga_akhir, status')
          .order('tgl_lelang', { ascending: false }),
        supabase.from('tb_barang').select('id_barang, nama_barang, foto_barang'),
      ]);

      const barangMap = new Map((barangData.data || []).map((item) => [item.id_barang, item]));

      setStats({
        barang: barangCount.count || 0,
        lelangDibuka: dibukaCount.count || 0,
        pembayaranMenunggu: menungguCount.count || 0,
        pembayaranSukses: suksesCount.count || 0,
      });
      setRecentLelang(
        (lelangData.data || []).map((item) => ({
          ...item,
          nama_barang: barangMap.get(item.id_barang)?.nama_barang || `Barang #${item.id_barang}`,
          foto_barang: barangMap.get(item.id_barang)?.foto_barang || '',
        }))
      );
    } catch (error) {
      console.error('Gagal mengambil beranda petugas:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const totalNilai = useMemo(() => {
    return recentLelang.reduce((sum, item) => sum + (Number(item.harga_akhir) || 0), 0);
  }, [recentLelang]);

  const totalPages = Math.max(1, Math.ceil(recentLelang.length / PAGE_SIZE));
  const paginatedRecentLelang = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return recentLelang.slice(start, start + PAGE_SIZE);
  }, [currentPage, recentLelang]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const cards = [
    { label: 'Total Barang', value: stats.barang, note: 'Siap dikelola petugas' },
    { label: 'Lelang Dibuka', value: stats.lelangDibuka, note: 'Sesi masih berjalan' },
    { label: 'Menunggu Verifikasi', value: stats.pembayaranMenunggu, note: 'Perlu dicek petugas' },
    { label: 'Pembayaran Sukses', value: stats.pembayaranSukses, note: 'Sudah lunas' },
  ];

  return (
    <>
      <Card className="mb-4 border-[#d7b78c] bg-[#f9eab8] py-0 shadow-none">
        <CardContent className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-lg font-bold tracking-tight text-[#7b1209] sm:text-xl">
            {namaPetugas ? `Beranda Petugas - ${namaPetugas}` : 'Beranda Petugas'}
          </div>
          <Badge className="rounded-md bg-[#6f0d06] px-3 py-1 text-white">Operasional Lelang</Badge>
        </CardContent>
      </Card>

      <section className="mb-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <Card key={card.label} className="border-0 bg-white py-0 shadow-none">
            <CardContent className="px-4 py-4">
              <p className="mb-2 text-sm font-semibold text-[#7b1209]">{card.label}</p>
              <strong className="block text-3xl font-extrabold text-[#3e0703]">
                {isLoading ? '...' : card.value}
              </strong>
              <p className="mt-2 text-xs text-[#9b6a54]">{card.note}</p>
            </CardContent>
          </Card>
        ))}
      </section>

      <section className="mb-4 grid gap-4 lg:grid-cols-[1.4fr_0.8fr]">
        <Card className="border-[#d8bba6] bg-white py-0 shadow-none">
          <CardHeader className="border-b border-[#ead9ca] px-4 py-3">
            <CardTitle className="text-sm font-semibold text-[#7b1209]">Lelang Terbaru</CardTitle>
          </CardHeader>
          <CardContent className="px-4 py-4">
            <Table>
              <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-14 text-[#7b1209]">No</TableHead>
                <TableHead className="text-[#7b1209]">Foto</TableHead>
                <TableHead className="text-[#7b1209]">Barang</TableHead>
                <TableHead className="text-[#7b1209]">Tanggal</TableHead>
                <TableHead className="text-[#7b1209]">Tenggat</TableHead>
                <TableHead className="text-[#7b1209]">Status</TableHead>
                <TableHead className="text-[#7b1209]">Harga Akhir</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-[#7b1209]">
                      Memuat data...
                    </TableCell>
                  </TableRow>
                ) : recentLelang.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-[#7b1209]">
                      Belum ada data lelang.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedRecentLelang.map((item, index) => (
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
                      <TableCell className="text-[#7b1209]">{item.status}</TableCell>
                      <TableCell className="text-[#7b1209]">Rp {formatCurrency(item.harga_akhir)}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
            {!isLoading && recentLelang.length > 0 ? (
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

        <Card className="border-[#d8bba6] bg-white py-0 shadow-none">
          <CardHeader className="border-b border-[#ead9ca] px-4 py-3">
            <CardTitle className="text-sm font-semibold text-[#7b1209]">Ringkasan Nilai</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 px-4 py-4">
            <div className="rounded-xl bg-[#fff4e8] px-4 py-3">
              <p className="text-sm text-[#7b1209]">Total nilai lelang terbaru</p>
              <strong className="text-xl text-[#3e0703]">Rp {isLoading ? '...' : formatCurrency(totalNilai)}</strong>
            </div>
            <div className="rounded-xl bg-[#fff4e8] px-4 py-3">
              <p className="text-sm text-[#7b1209]">Status panel</p>
              <strong className="text-xl text-[#3e0703]">{isLoading ? 'Memuat...' : 'Aktif'}</strong>
            </div>
          </CardContent>
        </Card>
      </section>
    </>
  );
}
