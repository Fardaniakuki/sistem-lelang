'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getSession } from '@/lib/auth-session';
import { supabase } from '@/lib/supabase';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

function formatCurrency(value) {
  return new Intl.NumberFormat('id-ID').format(value || 0);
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

export default function PenawaranMasyarakatPage() {
  const itemsPerPage = 3;
  const router = useRouter();
  const [session, setSession] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [rows, setRows] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    const currentSession = getSession();
    if (!currentSession || currentSession.role !== 'masyarakat') {
      window.location.replace('/login');
      return;
    }

    setSession(currentSession);
    fetchPenawaran(currentSession.id_user);
  }, [router]);

  const fetchPenawaran = async (idUser) => {
    setIsLoading(true);

    try {
      const [historyData, barangData, lelangData] = await Promise.all([
        supabase
          .from('history_lelang')
          .select('id_history, id_lelang, id_barang, penawaran_harga')
          .eq('id_user', idUser)
          .order('id_history', { ascending: false }),
        supabase.from('tb_barang').select('id_barang, nama_barang, foto_barang'),
        supabase.from('tb_lelang').select('id_lelang, status, harga_akhir'),
      ]);

      const barangMap = new Map((barangData.data || []).map((item) => [item.id_barang, item]));
      const lelangMap = new Map((lelangData.data || []).map((item) => [item.id_lelang, item]));

      setRows(
        (historyData.data || []).map((item) => ({
          ...item,
          nama_barang: barangMap.get(item.id_barang)?.nama_barang || `Barang #${item.id_barang}`,
          foto_barang: barangMap.get(item.id_barang)?.foto_barang || '',
          status: lelangMap.get(item.id_lelang)?.status || '-',
          harga_akhir: Number(lelangMap.get(item.id_lelang)?.harga_akhir) || 0,
        }))
      );
    } catch (error) {
      console.error('Gagal mengambil riwayat penawaran:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(rows.length / itemsPerPage));
  const paginatedRows = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return rows.slice(startIndex, startIndex + itemsPerPage);
  }, [currentPage, rows]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  return (
    <>
      <Card className="mb-4 border-[#d7b78c] bg-[#f9eab8] py-0 shadow-none">
        <CardContent className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-lg font-bold tracking-tight text-[#7b1209] sm:text-xl">
            Penawaran Saya{session?.nama ? ` - ${session.nama}` : ''}
          </div>
          <Badge className="rounded-md bg-[#6f0d06] px-3 py-1 text-white">Riwayat Penawaran</Badge>
        </CardContent>
      </Card>

      <Card className="border-[#d8bba6] bg-white py-0 shadow-none">
        <CardHeader className="border-b border-[#ead9ca] px-4 py-3">
          <CardTitle className="text-sm font-semibold text-[#7b1209]">Daftar Penawaran</CardTitle>
        </CardHeader>
        <CardContent className="px-4 py-4">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-14 text-[#7b1209]">No</TableHead>
                <TableHead className="text-[#7b1209]">Foto</TableHead>
                <TableHead className="text-[#7b1209]">Barang</TableHead>
                <TableHead className="text-[#7b1209]">Penawaran Saya</TableHead>
                <TableHead className="text-[#7b1209]">Harga Tertinggi</TableHead>
                <TableHead className="text-[#7b1209]">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-[#7b1209]">Memuat data...</TableCell>
                </TableRow>
              ) : rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-[#7b1209]">Belum ada penawaran.</TableCell>
                </TableRow>
              ) : (
                paginatedRows.map((item, index) => (
                  <TableRow key={item.id_history}>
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
                    <TableCell className="text-[#7b1209]">Rp {formatCurrency(item.penawaran_harga)}</TableCell>
                    <TableCell className="text-[#7b1209]">Rp {formatCurrency(item.harga_akhir)}</TableCell>
                    <TableCell className="text-[#7b1209]">{item.status}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>

          {!isLoading && rows.length > 0 ? (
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
    </>
  );
}
