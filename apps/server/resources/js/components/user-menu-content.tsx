import { t, useLocale } from '@/lib/i18n';
import { Link, router, usePage } from '@inertiajs/react';
import { Check, LogOut, Settings } from 'lucide-react';
import { switchLocalePreference } from '@/components/preferences-controls';
import {
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { UserInfo } from '@/components/user-info';
import { useMobileNavigation } from '@/hooks/use-mobile-navigation';
import { logout } from '@/routes';
import { edit } from '@/routes/profile';
import type { User } from '@/types';

type Props = {
    user: User;
};

export function UserMenuContent({ user }: Props) {
    const locale = useLocale();
    const isSupervisor = usePage().props.auth.role === 'Supervisor';
    const cleanup = useMobileNavigation();

    const handleLogout = () => {
        cleanup();
        router.flushAll();
    };

    return (
        <>
            <DropdownMenuLabel className="p-0 font-normal">
                <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                    <UserInfo user={user} showEmail={true} />
                </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
                <DropdownMenuItem asChild>
                    <Link
                        className="flex w-full cursor-pointer"
                        href={edit()}
                        prefetch
                        onClick={cleanup}
                    >
                        <Settings className="mr-2" />
                        {t('Settings')}
                    </Link>
                </DropdownMenuItem>
            </DropdownMenuGroup>
            {isSupervisor && (
                <>
                    <DropdownMenuSeparator />
                    <DropdownMenuLabel className="px-2 py-1 text-xs font-medium text-muted-foreground">
                        {t('Language')}
                    </DropdownMenuLabel>
                    <DropdownMenuGroup>
                        <DropdownMenuItem
                            onSelect={() => {
                                if (locale !== 'en') {
                                    void switchLocalePreference('en');
                                }
                            }}
                            className="flex cursor-pointer items-center justify-between"
                        >
                            <span>English</span>
                            {locale === 'en' && (
                                <Check className="size-4 text-primary" />
                            )}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                            onSelect={() => {
                                if (locale !== 'fil') {
                                    void switchLocalePreference('fil');
                                }
                            }}
                            className="flex cursor-pointer items-center justify-between"
                        >
                            <span>Filipino</span>
                            {locale === 'fil' && (
                                <Check className="size-4 text-primary" />
                            )}
                        </DropdownMenuItem>
                    </DropdownMenuGroup>
                </>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
                <Link
                    className="flex w-full cursor-pointer"
                    href={logout()}
                    as="button"
                    onClick={handleLogout}
                    data-test="logout-button"
                >
                    <LogOut className="mr-2" />
                    {t('Log out')}
                </Link>
            </DropdownMenuItem>
        </>
    );
}
