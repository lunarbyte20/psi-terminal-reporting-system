import { t, useLocale } from '@/lib/i18n';
import { Link, usePage } from '@inertiajs/react';
import {
    CalendarRange,
    CircleAlert,
    LayoutDashboard,
    NotebookPen,
} from 'lucide-react';
import { useEffect } from 'react';
import { cn } from '@/lib/utils';

const CEO_TABS = [
    { title: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
    { title: 'Monthly', href: '/reports/monthly', icon: CalendarRange },
    { title: 'Issues', href: '/issues', icon: CircleAlert },
    { title: 'Evaluation', href: '/evaluation', icon: NotebookPen },
] as const;

/** Fixed bottom tab bar on phones for the CEO PWA experience. */
export function CeoMobileNav() {
    useLocale();
    const { url, props } = usePage();
    const isCeo = props.auth.role === 'CEO';

    useEffect(() => {
        if (!isCeo) {
            return;
        }
        const mq = window.matchMedia('(max-width: 767px)');
        const sync = () => {
            document.documentElement.style.setProperty(
                '--ceo-bottom-nav-height',
                mq.matches ? '4rem' : '0px',
            );
        };
        sync();
        mq.addEventListener('change', sync);
        return () => {
            mq.removeEventListener('change', sync);
            document.documentElement.style.removeProperty(
                '--ceo-bottom-nav-height',
            );
        };
    }, [isCeo]);

    if (!isCeo) {
        return null;
    }

    const path = url.split('?')[0];

    return (
        <nav
            aria-label={t('CEO navigation')}
            className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85 md:hidden print:hidden"
        >
            <div className="grid grid-cols-4">
                {CEO_TABS.map((item) => {
                    const active =
                        path === item.href || path.startsWith(`${item.href}/`);
                    const Icon = item.icon;

                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            className={cn(
                                'flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium transition-colors',
                                active
                                    ? 'text-primary'
                                    : 'text-muted-foreground hover:text-foreground',
                            )}
                        >
                            <Icon
                                className={cn(
                                    'size-5',
                                    active && 'stroke-[2.2]',
                                )}
                                aria-hidden="true"
                            />
                            <span>{t(item.title)}</span>
                        </Link>
                    );
                })}
            </div>
        </nav>
    );
}
