'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { clearSession } from '@/lib/auth-session';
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
  { href: '/beranda', label: 'Beranda' },
  { href: '/beranda/registrasi', label: 'Registrasi' },
  { href: '/beranda/barang', label: 'Pendataan Barang' },
  { href: '/beranda/laporan', label: 'Laporan' },
];

export function AdminShell({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const handleLogout = () => {
    clearSession();
    router.push('/');
  };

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
              Keluar Admin
            </Button>
          </SidebarFooter>
        </Sidebar>

        <main className="min-h-screen p-4 sm:p-5 lg:h-screen lg:overflow-y-auto">
          <div className="mb-4">
            <Badge className="rounded-md bg-[#6f0d06] px-3 py-1 text-white">Administrator</Badge>
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
