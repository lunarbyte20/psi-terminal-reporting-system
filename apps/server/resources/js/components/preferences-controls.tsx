import { router, usePage } from '@inertiajs/react';
import { Moon, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { useAppearance } from '@/hooks/use-appearance';
import { type Locale, setLocale, t } from '@/lib/i18n';
import { savePreferences } from '@/lib/preferences';

/** Holds an in-flight language switch across LocaleBoundary remounts until Inertia refreshes `locale`. */
let pendingLocale: Locale | null = null;

export async function switchLocalePreference(next: Locale): Promise<void> {
    pendingLocale = next;
    try {
        await savePreferences({ locale: next });
        setLocale(next);
        router.reload({
            only: ['locale'],
            onFinish: () => {
                pendingLocale = null;
            },
        });
    } catch {
        pendingLocale = null;
        toast.error(t('Preferences could not be saved. Please try again.'));
    }
}

export function PreferencesControls() {
    const { auth, locale: savedLocale } = usePage().props;
    const isSupervisor = auth.role === 'Supervisor';
    const { appearance, resolvedAppearance, updateAppearance } =
        useAppearance();
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (pendingLocale !== null) {
            if (savedLocale === pendingLocale) {
                pendingLocale = null;
            }
        } else {
            setLocale(isSupervisor && savedLocale === 'fil' ? 'fil' : 'en');
        }
        if (auth.user?.theme) {
            updateAppearance(auth.user.theme as 'light' | 'dark' | 'system');
        }
        // Apply the persisted preference on a page visit, never remount the form.
    }, [
        auth.user?.id,
        auth.user?.theme,
        isSupervisor,
        savedLocale,
        updateAppearance,
    ]);

    async function changeTheme() {
        const previous = appearance;
        const next = resolvedAppearance === 'dark' ? 'light' : 'dark';
        updateAppearance(next);
        setSaving(true);
        try {
            await savePreferences({ theme: next });
        } catch {
            updateAppearance(previous);
            toast.error(t('Preferences could not be saved. Please try again.'));
        } finally {
            setSaving(false);
        }
    }

    const themeLabel =
        resolvedAppearance === 'dark'
            ? t('Dark mode. Switch to light mode')
            : t('Light mode. Switch to dark mode');

    return (
        <div className="flex shrink-0 items-center gap-1">
            <Tooltip>
                <TooltipTrigger asChild>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-10"
                        disabled={saving}
                        onClick={() => void changeTheme()}
                        aria-label={themeLabel}
                        aria-pressed={resolvedAppearance === 'dark'}
                    >
                        {resolvedAppearance === 'dark' ? (
                            <Sun className="size-5" aria-hidden="true" />
                        ) : (
                            <Moon className="size-5" aria-hidden="true" />
                        )}
                    </Button>
                </TooltipTrigger>
                <TooltipContent>{themeLabel}</TooltipContent>
            </Tooltip>
        </div>
    );
}
