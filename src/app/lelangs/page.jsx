'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getSession } from '@/lib/auth-session';
import { closeExpiredLelangSessions, formatDateTime } from '@/lib/lelang-utils';
import { supabase } from '@/lib/supabase';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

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

export default function LelangMasyarakatPage() {
  const router = useRouter();
  const [session, setSession] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(null);
  const [lelangRows, setLelangRows] = useState([]);
  const [bidValues, setBidValues] = useState({});
  const [bidWarnings, setBidWarnings] = useState({});

  const fetchLelang = useCallback(async (idUser) => {
    setIsLoading(true);

    try {
      await closeExpiredLelangSessions(supabase);

      const [lelangData, barangData, historyData] = await Promise.all([
        supabase
          .from('tb_lelang')
          .select('id_lelang, id_barang, tgl_lelang, batas_lelang, harga_akhir, status, id_user')
          .eq('status', 'dibuka')
          .order('tgl_lelang', { ascending: false }),
        supabase
          .from('tb_barang')
          .select('id_barang, nama_barang, harga_awal, deskripsi_barang, foto_barang, tanggal'),
        idUser
          ? supabase
              .from('history_lelang')
              .select('id_history, id_lelang, penawaran_harga')
              .eq('id_user', idUser)
              .order('id_history', { ascending: false })
          : Promise.resolve({ data: [] }),
      ]);

      const barangMap = new Map((barangData.data || []).map((item) => [item.id_barang, item]));
      const latestBidMap = new Map();

      (historyData.data || []).forEach((item) => {
        if (!latestBidMap.has(item.id_lelang)) {
          latestBidMap.set(item.id_lelang, item);
        }
      });

      const merged = (lelangData.data || []).map((item) => {
        const barang = barangMap.get(item.id_barang);
        const latestUserBid = latestBidMap.get(item.id_lelang);
        return {
          ...item,
          nama_barang: barang?.nama_barang || `Barang #${item.id_barang}`,
          harga_awal: Number(barang?.harga_awal) || 0,
          deskripsi_barang: barang?.deskripsi_barang || '',
          foto_barang: barang?.foto_barang || '',
          tanggal_barang: barang?.tanggal || null,
          sudahMenawar: !!latestUserBid,
          penawaranSaya: Number(latestUserBid?.penawaran_harga) || 0,
          sedangMemimpin: Number(item.id_user) === Number(idUser),
        };
      });

      setLelangRows(merged);
      setBidValues(
        Object.fromEntries(
          merged.map((item) => [item.id_lelang, String(Math.max(Number(item.harga_akhir) || 0, item.harga_awal || 0))])
        )
      );
    } catch (error) {
      console.error('Gagal mengambil data lelang masyarakat:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const currentSession = getSession();
    if (!currentSession || currentSession.role !== 'masyarakat') {
      window.location.replace('/login');
      return;
    }

    setSession(currentSession);
    fetchLelang(currentSession.id_user);
  }, [fetchLelang, router]);

  const handleBidChange = (idLelang, value) => {
    setBidValues((current) => ({ ...current, [idLelang]: value }));
    setBidWarnings((current) => ({ ...current, [idLelang]: '' }));
  };

  const handleBidSubmit = async (item) => {
    if (!session) return;

    setIsSubmitting(item.id_lelang);

    try {
      const { data: latestLelang } = await supabase
        .from('tb_lelang')
        .select('id_lelang, status, harga_akhir, id_user')
        .eq('id_lelang', item.id_lelang)
        .maybeSingle();

      if (!latestLelang || latestLelang.status !== 'dibuka') {
        setBidWarnings((current) => ({
          ...current,
          [item.id_lelang]: 'Lelang ini sudah ditutup atau tidak tersedia lagi.',
        }));
        await fetchLelang(session.id_user);
        return;
      }

      if (Number(latestLelang.id_user) === Number(session.id_user)) {
        setBidWarnings((current) => ({
          ...current,
          [item.id_lelang]: 'Kamu masih memegang penawaran tertinggi. Tunggu sampai ada penawar yang lebih tinggi.',
        }));
        await fetchLelang(session.id_user);
        return;
      }

      const nilaiTawaran = Number(bidValues[item.id_lelang]) || 0;
      const minimumBid = Math.max(Number(latestLelang.harga_akhir) || 0, Number(item.harga_awal) || 0);

      if (nilaiTawaran <= minimumBid) {
        setBidWarnings((current) => ({
          ...current,
          [item.id_lelang]:
            nilaiTawaran === minimumBid
              ? `Nominal penawaran tidak boleh sama dengan harga tertinggi saat ini. Masukkan angka di atas Rp ${formatCurrency(minimumBid)}.`
              : `Penawaran harus lebih tinggi dari Rp ${formatCurrency(minimumBid)}.`,
        }));
        await fetchLelang(session.id_user);
        return;
      }

      await supabase.from('history_lelang').insert({
        id_lelang: item.id_lelang,
        id_barang: item.id_barang,
        id_user: session.id_user,
        penawaran_harga: nilaiTawaran,
      });

      await supabase
        .from('tb_lelang')
        .update({
          harga_akhir: nilaiTawaran,
          id_user: session.id_user,
        })
        .eq('id_lelang', item.id_lelang);

      setBidWarnings((current) => ({ ...current, [item.id_lelang]: '' }));
      await fetchLelang(session.id_user);
    } catch (error) {
      console.error('Gagal mengirim penawaran:', error);
      setBidWarnings((current) => ({
        ...current,
        [item.id_lelang]: 'Penawaran gagal dikirim. Coba lagi sebentar.',
      }));
    } finally {
      setIsSubmitting(null);
    }
  };

  const stats = useMemo(() => {
    const total = lelangRows.length;
    const tertinggi = lelangRows.reduce((max, item) => Math.max(max, Number(item.harga_akhir) || item.harga_awal || 0), 0);
    return { total, tertinggi };
  }, [lelangRows]);

  return (
    <>
      <Card className="mb-4 border-[#d7b78c] bg-[#f9eab8] py-0 shadow-none">
        <CardContent className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-lg font-bold tracking-tight text-[#7b1209] sm:text-xl">
            Lelang Aktif{session?.nama ? ` - ${session.nama}` : ''}
          </div>
          <Badge className="rounded-md bg-[#6f0d06] px-3 py-1 text-white">Ajukan Penawaran</Badge>
        </CardContent>
      </Card>

      <section className="mb-4 grid gap-4 md:grid-cols-2">
        <Card className="border-[#d8bba6] bg-white py-0 shadow-none">
          <CardContent className="px-4 py-4">
            <p className="mb-2 text-sm font-semibold text-[#7b1209]">Total lelang dibuka</p>
            <strong className="text-3xl font-extrabold text-[#3e0703]">{isLoading ? '...' : stats.total}</strong>
          </CardContent>
        </Card>
        <Card className="border-[#d8bba6] bg-white py-0 shadow-none">
          <CardContent className="px-4 py-4">
            <p className="mb-2 text-sm font-semibold text-[#7b1209]">Penawaran tertinggi</p>
            <strong className="text-3xl font-extrabold text-[#3e0703]">
              Rp {isLoading ? '...' : formatCurrency(stats.tertinggi)}
            </strong>
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-4 xl:grid-cols-2">
        {isLoading ? (
          <Card className="border-[#d8bba6] bg-white py-0 shadow-none xl:col-span-2">
            <CardContent className="px-4 py-6 text-center text-[#7b1209]">Memuat data lelang...</CardContent>
          </Card>
        ) : lelangRows.length === 0 ? (
          <Card className="border-[#d8bba6] bg-white py-0 shadow-none xl:col-span-2">
            <CardContent className="px-4 py-6 text-center text-[#7b1209]">Belum ada lelang aktif saat ini.</CardContent>
          </Card>
        ) : (
          lelangRows.map((item) => {
            const minimumBid = Math.max(Number(item.harga_akhir) || 0, Number(item.harga_awal) || 0);
            const canBid = !item.sedangMemimpin;

            return (
              <Card key={item.id_lelang} className="border-[#d8bba6] bg-white py-0 shadow-none">
                <CardContent className="grid gap-4 p-4 md:grid-cols-[180px_1fr]">
                  <div className="overflow-hidden rounded-2xl border border-[#ead9ca] bg-[#fffaf3]">
                    {item.foto_barang ? (
                      <img
                        src={getFotoBarangSrc(item.foto_barang)}
                        alt={item.nama_barang}
                        className="h-full min-h-[180px] w-full object-cover"
                      />
                    ) : (
                      <div className="grid h-full min-h-[180px] place-items-center bg-[#f8e7b6] text-[#7b1209]">
                        {item.nama_barang.slice(0, 1).toUpperCase()}
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="text-lg font-bold text-[#3e0703]">{item.nama_barang}</h3>
                        <p className="mt-2 text-sm text-[#9b6a54]">
                          {item.deskripsi_barang || 'Belum ada deskripsi barang.'}
                        </p>
                      </div>
                      <Badge className="rounded-md bg-[#f8e7b6] px-3 py-1 text-[#7b1209] hover:bg-[#f8e7b6]">
                        Lelang dibuka
                      </Badge>
                    </div>

                    <div className="mt-4 grid gap-3 md:grid-cols-3">
                      <div className="rounded-xl bg-[#fff4e8] px-3 py-3">
                        <p className="text-xs uppercase tracking-[0.14em] text-[#9b6a54]">Harga awal</p>
                        <strong className="text-[#3e0703]">Rp {formatCurrency(item.harga_awal)}</strong>
                      </div>
                      <div className="rounded-xl bg-[#fff4e8] px-3 py-3">
                        <p className="text-xs uppercase tracking-[0.14em] text-[#9b6a54]">Harga tertinggi</p>
                        <strong className="text-[#3e0703]">Rp {formatCurrency(minimumBid)}</strong>
                      </div>
                      <div className="rounded-xl bg-[#fff4e8] px-3 py-3">
                        <p className="text-xs uppercase tracking-[0.14em] text-[#9b6a54]">Tanggal</p>
                        <strong className="text-[#3e0703]">{formatDate(item.tgl_lelang || item.tanggal_barang)}</strong>
                      </div>
                      <div className="rounded-xl bg-[#fff4e8] px-3 py-3 md:col-span-3">
                        <p className="text-xs uppercase tracking-[0.14em] text-[#9b6a54]">Tenggat lelang</p>
                        <strong className="text-[#3e0703]">{formatDateTime(item.batas_lelang)}</strong>
                      </div>
                    </div>

                    {item.sudahMenawar ? (
                      <div className="mt-3 rounded-xl bg-[#fff4e8] px-3 py-3 text-sm text-[#7b1209]">
                        <p className="font-semibold">
                          Penawaran saya: Rp {formatCurrency(item.penawaranSaya)}
                        </p>
                        <p className="mt-1 text-xs text-[#9b6a54]">
                          {item.sedangMemimpin
                            ? 'Kamu sedang memimpin. Tunggu sampai ada penawaran lebih tinggi untuk menawar lagi.'
                            : 'Penawaranmu sudah dikalahkan. Kamu boleh mengajukan tawaran baru.'}
                        </p>
                      </div>
                    ) : null}

                    <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                      <Input
                        type="number"
                        value={bidValues[item.id_lelang] || ''}
                        onChange={(event) => handleBidChange(item.id_lelang, event.target.value)}
                        className="border-[#d8bba6]"
                        disabled={!canBid}
                      />
                      <Button
                        type="button"
                        className="bg-[#8c1007] text-white hover:bg-[#6f0d06]"
                        disabled={isSubmitting === item.id_lelang || !canBid}
                        onClick={() => handleBidSubmit(item)}
                      >
                        {isSubmitting === item.id_lelang
                          ? 'Mengirim...'
                          : item.sedangMemimpin
                            ? 'Menunggu Penawaran Lain'
                            : 'Ajukan Penawaran'}
                      </Button>
                    </div>

                    <p className="mt-2 text-xs text-[#9b6a54]">
                      Penawaran harus lebih tinggi dari Rp {formatCurrency(minimumBid)}.
                    </p>
                    {bidWarnings[item.id_lelang] ? (
                      <p className="mt-2 text-xs font-medium text-[#8c1007]">
                        {bidWarnings[item.id_lelang]}
                      </p>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </section>
    </>
  );
}
