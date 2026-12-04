import { createInertiaApp } from '@inertiajs/react';
import { Fragment, type ReactNode } from 'react';
import { BackToTopButton } from '@/components/back-to-top-button';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { initializeTheme } from '@/hooks/use-appearance';
import AppLayout from '@/layouts/app-layout';
import AuthLayout from '@/layouts/auth-layout';
import SettingsLayout from '@/layouts/settings/layout';
import { useLocale } from '@/lib/i18n';

const appName = import.meta.env.VITE_APP_NAME || 'Laravel';

/**
 * Keys the rendered tree by the active locale so React Compiler's static JSX
 * memoization cleanly refreshes every translated label when switching EN <-> FIL.
 */
function LocaleBoundary({ children }: { children: ReactNode }) {
    const locale = useLocale();

    return <Fragment key={locale}>{children}</Fragment>;
}

void createInertiaApp({
    title: (title) => (title ? `${title} - ${appName}` : appName),
    layout: (name) => {
        switch (true) {
            case name === 'welcome':
                return null;
            case name.startsWith('auth/'):
                return AuthLayout;
            case name.startsWith('settings/'):
                return [AppLayout, SettingsLayout];
            default:
                return AppLayout;
        }
    },
    strictMode: true,
    withApp(app) {
        return (
            <LocaleBoundary>
                <TooltipProvider delayDuration={0}>
                    {app}
                    <BackToTopButton />
                    <Toaster />
                </TooltipProvider>
            </LocaleBoundary>
        );
    },
    progress: {
        color: '#ffe600',
    },
});

// This will set light / dark mode on load...
initializeTheme();
