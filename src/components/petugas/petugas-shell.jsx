'use client';

import { useEffect, useMemo, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { clearSession, getSessionSnapshot, subscribeSession } from '@/lib/auth-session';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
} from '@/components/ui/sidebar';

const menuItems = [
  { href: '/petugas', label: 'Beranda' },
  { href: '/petugas/barang', label: 'Pendataan Barang' },
  { href: '/petugas/lelang', label: 'Kelola Lelang' },
  { href: '/petugas/pembayaran', label: 'Pembayaran' },
  { href: '/petugas/laporan', label: 'Laporan' },
];

export function PetugasShell({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const sessionSnapshot = useSyncExternalStore(subscribeSession, getSessionSnapshot, () => null);
  const session = useMemo(() => {
    if (!sessionSnapshot) return null;

    try {
      return JSON.parse(sessionSnapshot);
    } catch {
      return null;
    }
  }, [sessionSnapshot]);

  useEffect(() => {
    if (!session || session.role !== 'petugas') {
      router.push('/login');
    }
  }, [router, session]);

  const handleLogout = () => {
    clearSession();
    router.push('/');
  };

  if (!session) return null;

  return (
    <div className="min-h-screen bg-[#f7efe3] text-[#3e0703] lg:h-screen lg:overflow-hidden">
      <div className="grid min-h-screen lg:h-screen lg:grid-cols-[220px_1fr]">
        <Sidebar className="bg-gradient-to-b from-[#8c1007] to-[#6f0d06] px-3 pt-4 text-white lg:sticky lg:top-0 lg:h-screen lg:overflow-hidden">
          <SidebarHeader className="border-b border-white/15 px-3 pb-5 pt-2 text-2xl font-extrabold">
            Nawaryuk
          </SidebarHeader>

          <SidebarContent className="overflow-hidden py-4">
            <SidebarMenu>
              {menuItems.map((item) => (
                <SidebarMenuButton key={item.href} asChild isActive={pathname === item.href}>
                  <Link href={item.href}>{item.label}</Link>
                </SidebarMenuButton>
              ))}
            </SidebarMenu>
          </SidebarContent>

          <SidebarFooter className="pb-5">
            <Button
              type="button"
              onClick={handleLogout}
              variant="ghost"
              className="justify-start rounded-xl bg-[#4a0705] px-4 py-6 text-white hover:bg-[#3a0504] hover:text-white"
            >
              Keluar Petugas
            </Button>
          </SidebarFooter>
        </Sidebar>

        <main className="min-h-screen p-4 sm:p-5 lg:h-screen lg:overflow-y-auto">
          <div className="mb-4">
            <Badge className="rounded-md bg-[#6f0d06] px-3 py-1 text-white">
              {session.nama ? `Petugas - ${session.nama}` : 'Petugas'}
            </Badge>
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
