import { usePage } from '@inertiajs/react';
import { AppContent } from '@/components/app-content';
import { AppShell } from '@/components/app-shell';
import { AppSidebar } from '@/components/app-sidebar';
import { AppSidebarHeader } from '@/components/app-sidebar-header';
import { CeoMobileNav } from '@/components/ceo-mobile-nav';
import { SupervisorMobileNav } from '@/components/supervisor-mobile-nav';
import type { AppLayoutProps } from '@/types';

export default function AppSidebarLayout({
    children,
    breadcrumbs = [],
}: AppLayoutProps) {
    const { url, props } = usePage();
    const role = props.auth.role;
    const path = url.split('?')[0];
    const hasMobileNav =
        role === 'CEO' ||
        (role === 'Supervisor' && !/^\/reports\/\d+\/edit$/.test(path));

    return (
        <AppShell variant="sidebar">
            <AppSidebar />
            <AppContent
                variant="sidebar"
                className={
                    hasMobileNav
                        ? 'min-w-0 overflow-x-clip pb-28 md:pb-14'
                        : 'min-w-0 overflow-x-clip pb-14'
                }
            >
                <AppSidebarHeader breadcrumbs={breadcrumbs} />
                {children}
            </AppContent>
            <CeoMobileNav />
            <SupervisorMobileNav />
        </AppShell>
    );
}
