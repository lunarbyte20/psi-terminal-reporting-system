import { t, useLocale } from '@/lib/i18n';
import { CheckCircle2, Circle } from 'lucide-react';
import { cn } from '@/lib/utils';

type Requirement = {
    label: string;
    met: boolean;
};

/**
 * Live auto-checking password requirements list matching the server's
 * Password::defaults() rule (min 12 chars, uppercase + lowercase letters,
 * at least one number, at least one symbol) plus confirmation matching and
 * optional difference from the current password.
 */
export function PasswordChecklist({
    password,
    confirmation,
    currentPassword,
    className,
}: {
    password: string;
    confirmation?: string;
    currentPassword?: string;
    className?: string;
}) {
    useLocale();

    const requirements: Requirement[] = [
        {
            label: t('At least 12 characters'),
            met: password.length >= 12,
        },
        {
            label: t('Uppercase and lowercase letters (A-Z, a-z)'),
            met: /[A-Z]/.test(password) && /[a-z]/.test(password),
        },
        {
            label: t('At least one number (0-9)'),
            met: /\d/.test(password),
        },
        {
            label: t('At least one symbol (!@#$…)'),
            met: /[^A-Za-z0-9]/.test(password),
        },
    ];

    if (confirmation !== undefined) {
        requirements.push({
            label: t('Passwords match'),
            met: password.length > 0 && password === confirmation,
        });
    }

    if (currentPassword !== undefined) {
        requirements.push({
            label: t('Different from current password'),
            met: password.length > 0 && password !== currentPassword,
        });
    }

    return (
        <ul
            aria-label={t('Password requirements')}
            className={cn(
                'grid grid-cols-1 gap-1.5 rounded-lg border bg-muted/30 p-3 text-xs sm:grid-cols-2',
                className,
            )}
        >
            {requirements.map((item) => (
                <li
                    key={item.label}
                    className={cn(
                        'flex items-center gap-1.5 transition-colors',
                        item.met
                            ? 'font-medium text-emerald-700 dark:text-emerald-400'
                            : 'text-muted-foreground',
                    )}
                >
                    {item.met ? (
                        <CheckCircle2
                            className="size-3.5 shrink-0"
                            aria-hidden="true"
                        />
                    ) : (
                        <Circle
                            className="size-3.5 shrink-0 opacity-60"
                            aria-hidden="true"
                        />
                    )}
                    <span>{item.label}</span>
                </li>
            ))}
        </ul>
    );
}
