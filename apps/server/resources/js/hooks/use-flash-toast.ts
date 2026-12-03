import { t } from '@/lib/i18n';
import { router } from '@inertiajs/react';
import type { CSSProperties } from 'react';
import { useEffect } from 'react';
import { toast } from 'sonner';
import type { FlashToast } from '@/types/ui';

export const TOAST_DURATION_MS: Record<FlashToast['type'], number> = {
    success: 4000,
    info: 4000,
    warning: 5000,
    error: 6000,
};

export function useFlashToast(): void {
    useEffect(() => {
        return router.on('flash', (event) => {
            const flash = (event as CustomEvent).detail?.flash;
            const data = flash?.toast as FlashToast | undefined;

            if (!data) {
                return;
            }

            const duration = TOAST_DURATION_MS[data.type] ?? 4000;

            toast[data.type](t(data.message), {
                duration,
                style: {
                    '--toast-duration': `${duration}ms`,
                } as CSSProperties,
            });
        });
    }, []);
}
