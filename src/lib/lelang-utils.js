export function formatDateTime(dateString) {
  if (!dateString) return '-';

  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(dateString));
}

export async function closeExpiredLelangSessions(supabase) {
  const now = new Date();

  const { data: openLelangRows, error } = await supabase
    .from('tb_lelang')
    .select('id_lelang, id_barang, id_user, id_petugas, harga_akhir, status, batas_lelang')
    .eq('status', 'dibuka')
    .not('batas_lelang', 'is', null);

  if (error) {
    throw error;
  }

  const expiredRows = (openLelangRows || []).filter((item) => new Date(item.batas_lelang).getTime() <= now.getTime());

  for (const item of expiredRows) {
    if (!item.id_user) {
      await supabase.from('tb_lelang').delete().eq('id_lelang', item.id_lelang);
      continue;
    }

    await supabase.from('tb_lelang').update({ status: 'ditutup' }).eq('id_lelang', item.id_lelang);

    const { data: existingPembayaran } = await supabase
      .from('tb_pembayaran')
      .select('id_pembayaran')
      .eq('id_lelang', item.id_lelang)
      .maybeSingle();

    const { data: rekeningAktif } = await supabase
      .from('tb_rekening')
      .select('id_rekening')
      .eq('id_petugas', item.id_petugas)
      .eq('is_aktif', true)
      .maybeSingle();

    const payload = {
      id_lelang: item.id_lelang,
      id_barang: item.id_barang,
      id_user: item.id_user,
      jumlah_pembayaran: Number(item.harga_akhir) || 0,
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
}
