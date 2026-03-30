'use client';

import { useEffect, useMemo, useState } from 'react';
import { CartesianGrid, Line, LineChart, XAxis } from 'recharts';
import { closeExpiredLelangSessions, formatDateTime } from '@/lib/lelang-utils';
import { supabase } from '@/lib/supabase';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart';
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

function formatShortDate(dateString) {
  if (!dateString) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
  }).format(new Date(dateString));
}

function getTodayStamp() {
  return new Date().toISOString().slice(0, 10);
}

function createDailySeries(days = 7) {
  const today = new Date();
  const series = [];

  for (let index = days - 1; index >= 0; index -= 1) {
    const current = new Date(today);
    current.setDate(today.getDate() - index);
    const iso = current.toISOString().slice(0, 10);

    series.push({
      date: iso,
      label: formatShortDate(iso),
      value: 0,
    });
  }

  return series;
}

function normalizeDay(value) {
  if (!value) return '';
  return String(value).slice(0, 10);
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

const chartConfig = {
  value: {
    label: 'Nilai',
    color: '#7a66f1',
  },
};

function MiniChart({ title, description, footer, data }) {
  return (
    <Card className="min-w-0 border-[#d8bba6] bg-white py-0 shadow-none">
      <CardHeader className="border-b border-[#ead9ca] px-4 py-3">
        <CardTitle className="text-sm font-semibold text-[#7b1209]">{title}</CardTitle>
        <CardDescription className="text-xs text-[#9b6a54]">{description}</CardDescription>
      </CardHeader>
      <CardContent className="px-4 py-4">
        <ChartContainer
          config={chartConfig}
          className="h-44 min-h-44 min-w-0 rounded-md border border-[#ead9ca] bg-[#fffdf9] p-2"
        >
          <LineChart accessibilityLayer data={data} margin={{ left: 6, right: 6, top: 12 }}>
            <CartesianGrid vertical={false} stroke="#ead9ca" />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              fontSize={12}
              stroke="#9b6a54"
            />
            <ChartTooltip cursor={false} content={<ChartTooltipContent hideLabel />} />
            <Line dataKey="value" type="natural" stroke="var(--color-value)" strokeWidth={2} dot={false} />
          </LineChart>
        </ChartContainer>
      </CardContent>
      <CardFooter className="border-t border-[#ead9ca] bg-[#fffaf3] px-4 py-3 text-xs text-[#9b6a54]">
        {footer}
      </CardFooter>
    </Card>
  );
}

export default function AdminDashboard() {
  const [isLoading, setIsLoading] = useState(true);
  const [stats, setStats] = useState({
    barang: 0,
    lelangDibuka: 0,
    masyarakat: 0,
    pembayaranBerhasil: 0,
  });
  const [recentBarang, setRecentBarang] = useState([]);
  const [dailyBidIndex, setDailyBidIndex] = useState(() => createDailySeries());
  const [dailyIncreaseIndex, setDailyIncreaseIndex] = useState(() => createDailySeries());
  const [dailySales, setDailySales] = useState(() => createDailySeries());

  useEffect(() => {
    fetchDashboard();
  }, []);

  const fetchDashboard = async () => {
    setIsLoading(true);

    try {
      await closeExpiredLelangSessions(supabase);

      const [
        barangCount,
        lelangDibukaCount,
        masyarakatCount,
        pembayaranBerhasilCount,
        barangData,
        lelangData,
        lelangTrendData,
        pembayaranTrendData,
      ] =
        await Promise.all([
          supabase.from('tb_barang').select('*', { count: 'exact', head: true }),
          supabase.from('tb_lelang').select('*', { count: 'exact', head: true }).eq('status', 'dibuka'),
          supabase.from('tb_masyarakat').select('*', { count: 'exact', head: true }),
          supabase
            .from('tb_pembayaran')
            .select('*', { count: 'exact', head: true })
            .eq('status', 'Sudah Dibayar'),
          supabase
            .from('tb_barang')
            .select('id_barang, nama_barang, tanggal, harga_awal, foto_barang, deskripsi_barang'),
          supabase
            .from('tb_lelang')
            .select('id_lelang, id_barang, tgl_lelang, batas_lelang, harga_akhir, status')
            .eq('status', 'dibuka')
            .order('tgl_lelang', { ascending: false })
            .limit(3),
          supabase.from('tb_lelang').select('id_lelang, id_barang, tgl_lelang, harga_akhir'),
          supabase
            .from('tb_pembayaran')
            .select('id_pembayaran, tgl_pembayaran, jumlah_pembayaran, status')
            .eq('status', 'Sudah Dibayar'),
        ]);

      const barangMap = new Map((barangData.data || []).map((item) => [item.id_barang, item]));
      const mergedBarang = (lelangData.data || []).map((item) => {
        const barang = barangMap.get(item.id_barang);
        return {
          id_lelang: item.id_lelang,
          id_barang: item.id_barang,
          nama_barang: barang?.nama_barang || `Barang #${item.id_barang}`,
          tanggal: item.tgl_lelang || barang?.tanggal,
          harga_awal: barang?.harga_awal || 0,
          foto_barang: barang?.foto_barang || '',
          deskripsi_barang: barang?.deskripsi_barang || '',
          status: item.status,
          harga_akhir: item.harga_akhir || 0,
        };
      });

      setStats({
        barang: barangCount.count || 0,
        lelangDibuka: lelangDibukaCount.count || 0,
        masyarakat: masyarakatCount.count || 0,
        pembayaranBerhasil: pembayaranBerhasilCount.count || 0,
      });
      setRecentBarang(mergedBarang);

      const barangHargaAwalMap = new Map((barangData.data || []).map((item) => [item.id_barang, Number(item.harga_awal) || 0]));
      const bidSeries = createDailySeries();
      const increaseSeries = createDailySeries();
      const salesSeries = createDailySeries();

      const bidIndexMap = new Map(bidSeries.map((item) => [item.date, item]));
      const increaseIndexMap = new Map(increaseSeries.map((item) => [item.date, item]));
      const salesMap = new Map(salesSeries.map((item) => [item.date, item]));

      (lelangTrendData.data || []).forEach((item) => {
        const day = normalizeDay(item.tgl_lelang);
        if (!bidIndexMap.has(day) && !increaseIndexMap.has(day)) return;

        const hargaAwal = barangHargaAwalMap.get(item.id_barang) || 0;
        const hargaAkhir = Number(item.harga_akhir) || 0;

        if (bidIndexMap.has(day)) {
          bidIndexMap.get(day).value += 1;
        }

        if (increaseIndexMap.has(day)) {
          increaseIndexMap.get(day).value += Math.max(0, hargaAkhir - hargaAwal);
        }
      });

      (pembayaranTrendData.data || []).forEach((item) => {
        const day = normalizeDay(item.tgl_pembayaran);
        if (!salesMap.has(day)) return;
        salesMap.get(day).value += Number(item.jumlah_pembayaran) || 0;
      });

      setDailyBidIndex(bidSeries);
      setDailyIncreaseIndex(increaseSeries);
      setDailySales(salesSeries);
    } catch (error) {
      console.error('Gagal mengambil data beranda:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const todayKey = getTodayStamp();
  const bidToday = useMemo(
    () => dailyBidIndex.find((item) => item.date === todayKey)?.value || 0,
    [dailyBidIndex, todayKey]
  );
  const increaseToday = useMemo(
    () => dailyIncreaseIndex.find((item) => item.date === todayKey)?.value || 0,
    [dailyIncreaseIndex, todayKey]
  );
  const salesToday = useMemo(
    () => dailySales.find((item) => item.date === todayKey)?.value || 0,
    [dailySales, todayKey]
  );

  const cards = [
    { label: 'Jumlah Barang Tersedia', value: isLoading ? '...' : stats.barang, foot: 'Data barang' },
    { label: 'Jumlah Barang Dibuka', value: isLoading ? '...' : stats.lelangDibuka, foot: 'Sesi aktif' },
    { label: 'Jumlah Partisipan', value: isLoading ? '...' : stats.masyarakat, foot: 'Pengguna terdaftar' },
    {
      label: 'Pembayaran Berhasil',
      value: isLoading ? '...' : stats.pembayaranBerhasil,
      foot: 'Status lunas',
    },
  ];

  return (
    <>
      <Card className="mb-4 border-[#d7b78c] bg-[#f9eab8] py-0 shadow-none">
        <CardContent className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-lg font-bold tracking-tight text-[#7b1209] sm:text-xl">Beranda Admin</div>
          <Badge className="rounded-md bg-[#6f0d06] px-3 py-1 text-white">Ringkasan Hari Ini</Badge>
        </CardContent>
      </Card>

      <section className="mb-4 grid max-w-5xl gap-3 md:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <Card
            key={card.label}
            className="h-full min-h-[124px] border-0 bg-gradient-to-b from-[#850c08] to-[#d2160d] py-0 text-white shadow-none"
          >
            <CardContent className="flex h-full flex-col justify-between px-4 py-3">
              <p className="mb-2 text-sm font-semibold">{card.label}</p>
              <strong className="mb-1 block text-3xl font-extrabold">{card.value}</strong>
              <span className="text-xs text-white/90">{card.foot}</span>
            </CardContent>
          </Card>
        ))}
      </section>

      <Card className="mb-4 border-[#d8bba6] bg-white py-0 shadow-none">
        <CardHeader className="border-b border-[#ead9ca] px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <CardTitle className="text-sm font-semibold text-[#7b1209]">
              Barang Lelang Terbaru
            </CardTitle>
            <Button variant="ghost" className="h-auto p-0 text-xs text-[#7b1209] hover:bg-transparent">
              Lihat semua
            </Button>
          </div>
        </CardHeader>
        <CardContent className="px-4 py-4">
          <div className="grid gap-3 lg:grid-cols-3">
            {isLoading ? (
              <div className="rounded-md bg-[#f8e7b6] px-4 py-6 text-center text-sm text-[#7b1209]">
                Memuat data barang...
              </div>
            ) : recentBarang.length === 0 ? (
              <div className="rounded-md bg-[#f8e7b6] px-4 py-6 text-center text-sm text-[#7b1209]">
                Belum ada barang terbaru.
              </div>
            ) : (
              recentBarang.map((item) => (
                <Card key={item.id_lelang} className="border-0 bg-[#f8e7b6] py-0 shadow-none">
                  <CardContent className="flex gap-3 px-3 py-3">
                    {item.foto_barang ? (
                      <img
                        src={getFotoBarangSrc(item.foto_barang)}
                        alt={item.nama_barang}
                        className="h-[72px] w-[72px] shrink-0 rounded-md object-cover"
                      />
                    ) : (
                      <div className="grid h-[72px] w-[72px] shrink-0 place-items-center rounded-md bg-gradient-to-br from-[#8c1007] to-[#3e0703] text-2xl font-extrabold text-white">
                        {item.nama_barang.slice(0, 1).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h4 className="mb-2 text-sm font-semibold text-[#3e0703]">{item.nama_barang}</h4>
                      <p className="text-xs text-[#7b1209]">
                        Harga awal: Rp {formatCurrency(item.harga_awal)}
                      </p>
                      <p className="text-xs font-semibold text-[#7b1209]">
                        Status: {item.status}
                      </p>
                      <p className="line-clamp-2 text-xs text-[#9b6a54]">
                        {item.deskripsi_barang || 'Belum ada deskripsi barang.'}
                      </p>
                      <p className="mt-1 text-xs text-[#9b6a54]">
                        Tenggat: {formatDateTime(item.batas_lelang)}
                      </p>
                      <p className="mt-1 text-xs font-semibold text-[#7b1209]">
                        Tanggal: {formatDate(item.tanggal)}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      <section className="mb-4 space-y-3">
        <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <MiniChart
          title="Jumlah Penawaran per Hari"
          description="Diagram jumlah aktivitas penawaran dalam 7 hari terakhir"
          footer={`Hari ini: ${isLoading ? '...' : bidToday} penawaran`}
          data={dailyBidIndex}
        />
        <MiniChart
          title="Kenaikan Harga per Hari"
          description="Diagram total kenaikan harga dalam 7 hari terakhir"
          footer={`Hari ini: ${isLoading ? '...' : `Rp ${formatCurrency(increaseToday)}`}`}
          data={dailyIncreaseIndex}
        />
        </div>
      </section>

      <Card className="border-[#d8bba6] bg-white py-0 shadow-none">
        <CardContent className="grid gap-3 px-4 py-4 md:grid-cols-2">
          <div className="flex items-center justify-between gap-3 rounded-md bg-[#faf3e7] px-3 py-3">
            <span className="text-sm text-[#7b1209]">Jumlah penawaran hari ini</span>
            <strong className="text-sm text-[#3e0703]">{isLoading ? '...' : bidToday}</strong>
          </div>
          <div className="flex items-center justify-between gap-3 rounded-md bg-[#faf3e7] px-3 py-3">
            <span className="text-sm text-[#7b1209]">Penjualan hari ini</span>
            <strong className="text-sm text-[#3e0703]">Rp {isLoading ? '...' : formatCurrency(salesToday)}</strong>
          </div>
        </CardContent>
      </Card>

      <Card className="mt-4 border-[#d8bba6] bg-white py-0 shadow-none">
        <CardHeader className="border-b border-[#ead9ca] px-4 py-3">
          <CardTitle className="text-sm font-semibold text-[#7b1209]">Ringkasan Barang</CardTitle>
        </CardHeader>
        <CardContent className="px-4 py-4">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="text-[#7b1209]">Foto</TableHead>
                <TableHead className="text-[#7b1209]">Barang</TableHead>
                <TableHead className="text-[#7b1209]">Tanggal</TableHead>
                <TableHead className="text-[#7b1209]">Tenggat</TableHead>
                <TableHead className="text-[#7b1209]">Status</TableHead>
                <TableHead className="text-[#7b1209]">Harga Awal</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-[#7b1209]">
                    Memuat data...
                  </TableCell>
                </TableRow>
              ) : recentBarang.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-[#7b1209]">
                    Belum ada data barang.
                  </TableCell>
                </TableRow>
              ) : (
                recentBarang.map((item) => (
                  <TableRow key={item.id_lelang}>
                    <TableCell>
                      {item.foto_barang ? (
                        <img
                          src={getFotoBarangSrc(item.foto_barang)}
                          alt={item.nama_barang}
                          className="h-12 w-12 rounded-lg object-cover"
                        />
                      ) : (
                        <div className="grid h-12 w-12 place-items-center rounded-lg bg-[#f8e7b6] text-xs font-semibold text-[#7b1209]">
                          {item.nama_barang.slice(0, 1).toUpperCase()}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="font-medium text-[#3e0703]">{item.nama_barang}</TableCell>
                    <TableCell className="text-[#7b1209]">{formatDate(item.tanggal)}</TableCell>
                    <TableCell className="text-[#7b1209]">{formatDateTime(item.batas_lelang)}</TableCell>
                    <TableCell className="text-[#7b1209]">{item.status}</TableCell>
                    <TableCell className="text-[#7b1209]">Rp {formatCurrency(item.harga_awal)}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </>
  );
}
