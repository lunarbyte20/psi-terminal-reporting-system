import { t, useLocale } from '@/lib/i18n';
import { router } from '@inertiajs/react';
import { RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/**
 * Reloads the current page's data in place. The URL is unchanged, so search,
 * filters, sort, and page stay as they are and current rows remain visible.
 */
export function RefreshButton({ only }: { only?: string[] }) {
    useLocale();
    const [state, setState] = useState<'idle' | 'loading' | 'done' | 'failed'>(
        'idle',
    );

    function refresh() {
        setState('loading');
        router.reload({
            only,
            onSuccess: () => setState('done'),
            onError: () => setState('failed'),
            onFinish: (visit) => {
                if (visit.cancelled || visit.interrupted) setState('failed');
            },
        });
    }

    return (
        <>
            <Button
                type="button"
                variant="view"
                onClick={refresh}
                disabled={state === 'loading'}
                aria-label={t('Refresh')}
                className="h-9 w-9 shrink-0 px-0 sm:w-auto sm:px-3"
            >
                <RefreshCw
                    aria-hidden="true"
                    className={cn(state === 'loading' && 'animate-spin')}
                />
                <span className="hidden sm:inline">
                    {state === 'loading' ? t('Refreshing…') : t('Refresh')}
                </span>
            </Button>
            <span role="status" className="sr-only">
                {state === 'done' && t('List refreshed.')}
                {state === 'failed' &&
                    t('The list could not be refreshed. Try again.')}
            </span>
        </>
    );
}
