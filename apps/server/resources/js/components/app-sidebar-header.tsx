import { t, useLocale } from '@/lib/i18n';
import { usePage } from '@inertiajs/react';
import AppLogo from '@/components/app-logo';
import { NotificationBell } from '@/components/notification-bell';
import { PreferencesControls } from '@/components/preferences-controls';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SidebarTrigger } from '@/components/ui/sidebar';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { UserMenuContent } from '@/components/user-menu-content';
import { useInitials } from '@/hooks/use-initials';
import type { BreadcrumbItem as BreadcrumbItemType } from '@/types';

export function AppSidebarHeader(_props: {
    breadcrumbs?: BreadcrumbItemType[];
}) {
    useLocale();
    const { auth } = usePage().props;
    const getInitials = useInitials();
    const hasMobileNav = auth.role === 'CEO' || auth.role === 'Supervisor';

    return (
        <header
            aria-label={t('Navigation menu')}
            className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-sidebar-border/50 bg-background/95 px-3 backdrop-blur supports-[backdrop-filter]:bg-background/80 sm:h-12 sm:px-4 md:static md:bg-transparent md:backdrop-blur-none"
        >
            <div className="flex min-w-0 items-center gap-2">
                {hasMobileNav && (
                    <div className="flex min-w-0 items-center md:hidden">
                        <AppLogo />
                    </div>
                )}
                <Tooltip>
                    <TooltipTrigger asChild>
                        <SidebarTrigger
                            className={
                                hasMobileNav
                                    ? 'hidden size-10 sm:-ml-1 md:inline-flex'
                                    : 'size-10 sm:-ml-1'
                            }
                            aria-label={t('Open menu')}
                        />
                    </TooltipTrigger>
                    <TooltipContent>{t('Open menu')}</TooltipContent>
                </Tooltip>
            </div>
            <div className="flex items-center gap-1">
                <PreferencesControls />
                {auth.can.accessOperations && <NotificationBell />}
                {hasMobileNav && auth.user && (
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={t('Account menu')}
                                className="size-9 rounded-full p-0 md:hidden"
                            >
                                <Avatar className="size-8 overflow-hidden rounded-full border">
                                    <AvatarImage
                                        src={auth.user.avatar}
                                        alt={auth.user.name}
                                    />
                                    <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
                                        {getInitials(auth.user.name)}
                                    </AvatarFallback>
                                </Avatar>
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                            className="min-w-56 rounded-lg"
                            align="end"
                            side="bottom"
                        >
                            <UserMenuContent user={auth.user} />
                        </DropdownMenuContent>
                    </DropdownMenu>
                )}
            </div>
        </header>
    );
}
