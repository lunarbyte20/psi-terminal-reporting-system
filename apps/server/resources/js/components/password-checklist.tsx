import { t, useLocale } from '@/lib/i18n';
import { CheckCircle2, Circle } from 'lucide-react';
import { cn } from '@/lib/utils';

type Requirement = {
    label: string;
    met: boolean;
};

/**
 * Live auto-checking password requirements list matching the server's
 * Password::defaults() rule (min 8 chars, at least 1 letter, at least 1 number)
 * plus confirmation matching.
 */
export function PasswordChecklist({
    password,
    confirmation,
    className,
}: {
    password: string;
    confirmation?: string;
    className?: string;
}) {
    useLocale();

    const requirements: Requirement[] = [
        {
            label: t('At least 8 characters'),
            met: password.length >= 8,
        },
        {
            label: t('Contains a letter (A-Z)'),
            met: /[A-Za-z]/.test(password),
        },
        {
            label: t('Contains a number (0-9)'),
            met: /\d/.test(password),
        },
    ];

    if (confirmation !== undefined) {
        requirements.push({
            label: t('Passwords match'),
            met: password.length > 0 && password === confirmation,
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
