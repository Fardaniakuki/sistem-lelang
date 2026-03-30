'use client';

import { useEffect, useMemo, useState } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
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

function getTodayStamp() {
  return new Date().toISOString().slice(0, 10);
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

export default function PetugasLaporanPage() {
  const PAGE_SIZE = 3;
  const [isLoading, setIsLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [lelangRows, setLelangRows] = useState([]);
  const [summary, setSummary] = useState({ dibuka: 0, ditutup: 0, sudahDibayar: 0 });
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    fetchLaporan();
  }, []);

  const fetchLaporan = async () => {
    setIsLoading(true);

    try {
      await closeExpiredLelangSessions(supabase);

      const [dibuka, ditutup, dibayar, lelangData, barangData] = await Promise.all([
        supabase.from('tb_lelang').select('*', { count: 'exact', head: true }).eq('status', 'dibuka'),
        supabase.from('tb_lelang').select('*', { count: 'exact', head: true }).eq('status', 'ditutup'),
        supabase.from('tb_pembayaran').select('*', { count: 'exact', head: true }).eq('status', 'Sudah Dibayar'),
        supabase
          .from('tb_lelang')
          .select('id_lelang, id_barang, tgl_lelang, batas_lelang, harga_akhir, status')
          .order('tgl_lelang', { ascending: false }),
        supabase.from('tb_barang').select('id_barang, nama_barang, foto_barang'),
      ]);

      const barangMap = new Map((barangData.data || []).map((item) => [item.id_barang, item]));

      setSummary({
        dibuka: dibuka.count || 0,
        ditutup: ditutup.count || 0,
        sudahDibayar: dibayar.count || 0,
      });
      setLelangRows(
        (lelangData.data || []).map((item) => ({
          ...item,
          nama_barang: barangMap.get(item.id_barang)?.nama_barang || `Barang #${item.id_barang}`,
          foto_barang: barangMap.get(item.id_barang)?.foto_barang || '',
        }))
      );
    } catch (error) {
      console.error('Gagal mengambil laporan petugas:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const totalNilai = useMemo(() => lelangRows.reduce((sum, item) => sum + (Number(item.harga_akhir) || 0), 0), [lelangRows]);
  const totalPages = Math.max(1, Math.ceil(lelangRows.length / PAGE_SIZE));
  const paginatedRows = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return lelangRows.slice(start, start + PAGE_SIZE);
  }, [currentPage, lelangRows]);

  const exportRows = useMemo(
    () =>
      lelangRows.map((item, index) => ({
        No: index + 1,
        Barang: item.nama_barang,
        Tanggal: formatDate(item.tgl_lelang),
        Status: item.status,
        'Harga Akhir': Number(item.harga_akhir) || 0,
      })),
    [lelangRows]
  );

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const handleExportExcel = () => {
    setIsExporting(true);

    try {
      const workbook = XLSX.utils.book_new();
      const summarySheet = XLSX.utils.aoa_to_sheet([
        ['LAPORAN PETUGAS NAWARYUK'],
        ['Tanggal Cetak', formatDate(getTodayStamp())],
        [],
        ['Ringkasan', 'Nilai'],
        ['Lelang dibuka', summary.dibuka],
        ['Lelang ditutup', summary.ditutup],
        ['Pembayaran berhasil', summary.sudahDibayar],
        ['Total nilai akhir', totalNilai],
      ]);
      const detailSheet = XLSX.utils.aoa_to_sheet([
        ['RIWAYAT LELANG PETUGAS'],
        ['Tanggal Cetak', formatDate(getTodayStamp())],
        [],
        ['No', 'Barang', 'Tanggal', 'Status', 'Harga Akhir'],
        ...exportRows.map((row) => [row.No, row.Barang, row.Tanggal, row.Status, row['Harga Akhir']]),
      ]);

      summarySheet['!cols'] = [{ wch: 28 }, { wch: 18 }];
      detailSheet['!cols'] = [{ wch: 8 }, { wch: 32 }, { wch: 16 }, { wch: 14 }, { wch: 18 }];
      detailSheet['!autofilter'] = { ref: 'A4:E4' };
      detailSheet['!freeze'] = { xSplit: 0, ySplit: 4 };
      summarySheet['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 1 } }];
      detailSheet['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 4 } }];

      XLSX.utils.book_append_sheet(workbook, summarySheet, 'Ringkasan');
      XLSX.utils.book_append_sheet(workbook, detailSheet, 'Riwayat Lelang');
      XLSX.writeFile(workbook, `laporan-petugas-${getTodayStamp()}.xlsx`);
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportPdf = () => {
    setIsExporting(true);

    try {
      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.getWidth();

      doc.setFillColor(140, 16, 7);
      doc.rect(0, 0, pageWidth, 30, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(18);
      doc.text('Laporan Petugas Nawaryuk', 14, 18);
      doc.setFontSize(10);
      doc.text(`Tanggal cetak: ${formatDate(getTodayStamp())}`, 14, 25);

      doc.setTextColor(62, 7, 3);
      doc.setDrawColor(216, 187, 166);
      doc.setFillColor(255, 250, 243);
      doc.roundedRect(14, 38, 182, 36, 4, 4, 'FD');

      doc.setFontSize(11);
      doc.text(`Lelang dibuka: ${summary.dibuka}`, 18, 50);
      doc.text(`Lelang ditutup: ${summary.ditutup}`, 18, 59);
      doc.text(`Pembayaran berhasil: ${summary.sudahDibayar}`, 100, 50);
      doc.text(`Total nilai akhir: Rp ${formatCurrency(totalNilai)}`, 100, 59);

      autoTable(doc, {
        startY: 82,
        head: [['No', 'Barang', 'Tanggal', 'Status', 'Harga Akhir']],
        body: exportRows.map((row) => [row.No, row.Barang, row.Tanggal, row.Status, `Rp ${formatCurrency(row['Harga Akhir'])}`]),
        styles: {
          fontSize: 10,
          cellPadding: 3,
          textColor: [62, 7, 3],
          lineColor: [234, 217, 202],
          lineWidth: 0.2,
        },
        headStyles: {
          fillColor: [140, 16, 7],
          textColor: [255, 255, 255],
          halign: 'center',
        },
        alternateRowStyles: {
          fillColor: [255, 250, 243],
        },
        columnStyles: {
          0: { halign: 'center', cellWidth: 14 },
          1: { cellWidth: 70 },
          2: { halign: 'center', cellWidth: 30 },
          3: { halign: 'center', cellWidth: 28 },
          4: { halign: 'right', cellWidth: 36 },
        },
        margin: { left: 14, right: 14 },
      });

      doc.save(`laporan-petugas-${getTodayStamp()}.pdf`);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <>
      <Card className="mb-4 border-[#d7b78c] bg-[#f9eab8] py-0 shadow-none">
        <CardContent className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-lg font-bold tracking-tight text-[#7b1209] sm:text-xl">Laporan Petugas</div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="h-9 rounded-md bg-[#6f0d06] px-4 py-0 text-sm font-semibold text-white">
              Cetak Laporan
            </Badge>
            <Button type="button" onClick={handleExportPdf} disabled={isLoading || isExporting} className="h-9 px-4 text-sm font-semibold bg-[#8c1007] text-white hover:bg-[#6f0d06]">
              Cetak PDF
            </Button>
            <Button type="button" onClick={handleExportExcel} disabled={isLoading || isExporting} variant="outline" className="h-9 px-4 text-sm font-semibold border-[#8c1007] text-[#7b1209] hover:bg-[#fff4e8]">
              Cetak Excel
            </Button>
          </div>
        </CardContent>
      </Card>

      <section className="mb-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Card className="border-[#d8bba6] bg-white py-0 shadow-none">
          <CardContent className="px-4 py-4">
            <p className="mb-2 text-sm font-semibold text-[#7b1209]">Lelang dibuka</p>
            <strong className="text-3xl font-extrabold text-[#3e0703]">{isLoading ? '...' : summary.dibuka}</strong>
          </CardContent>
        </Card>
        <Card className="border-[#d8bba6] bg-white py-0 shadow-none">
          <CardContent className="px-4 py-4">
            <p className="mb-2 text-sm font-semibold text-[#7b1209]">Lelang ditutup</p>
            <strong className="text-3xl font-extrabold text-[#3e0703]">{isLoading ? '...' : summary.ditutup}</strong>
          </CardContent>
        </Card>
        <Card className="border-[#d8bba6] bg-white py-0 shadow-none">
          <CardContent className="px-4 py-4">
            <p className="mb-2 text-sm font-semibold text-[#7b1209]">Pembayaran berhasil</p>
            <strong className="text-3xl font-extrabold text-[#3e0703]">{isLoading ? '...' : summary.sudahDibayar}</strong>
          </CardContent>
        </Card>
        <Card className="border-[#d8bba6] bg-white py-0 shadow-none">
          <CardContent className="px-4 py-4">
            <p className="mb-2 text-sm font-semibold text-[#7b1209]">Total nilai akhir</p>
            <strong className="text-3xl font-extrabold text-[#3e0703]">Rp {isLoading ? '...' : formatCurrency(totalNilai)}</strong>
          </CardContent>
        </Card>
      </section>

      <Card className="border-[#d8bba6] bg-white py-0 shadow-none">
        <CardHeader className="border-b border-[#ead9ca] px-4 py-3">
          <CardTitle className="text-sm font-semibold text-[#7b1209]">Riwayat Lelang</CardTitle>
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
                  <TableCell colSpan={7} className="text-center text-[#7b1209]">Memuat data...</TableCell>
                </TableRow>
              ) : lelangRows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-[#7b1209]">Belum ada data lelang.</TableCell>
                </TableRow>
              ) : (
                paginatedRows.map((item, index) => (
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
          {!isLoading && lelangRows.length > 0 ? (
            <div className="mt-4 flex flex-col gap-3 border-t border-[#ead9ca] pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-[#7b1209]">
                Halaman {currentPage} dari {totalPages}
              </p>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="border-[#d8bba6] text-[#7b1209] hover:bg-[#fff4e8]"
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                >
                  Sebelumnya
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="border-[#d8bba6] text-[#7b1209] hover:bg-[#fff4e8]"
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
