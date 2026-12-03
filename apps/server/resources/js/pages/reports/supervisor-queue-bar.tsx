import { t, useLocale } from '@/lib/i18n';
import { router } from '@inertiajs/react';
import { CheckCircle2 } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';
import type { ReportStatus } from '@/types';

export type QueueTerminal = {
    terminal_id: number;
    terminal_name: string;
    report_id: number | null;
    status: ReportStatus | null;
    is_current: boolean;
};

export type SupervisorEncodingQueue = {
    supervisor: { id: number; name: string };
    week_id: number;
    completed_count: number;
    total_count: number;
    terminals: QueueTerminal[];
    next_unencoded: {
        terminal_id: number;
        terminal_name: string;
        report_id: number | null;
        status: ReportStatus | null;
    } | null;
};

export function openQueueTerminal(
    weekId: number,
    target: {
        terminal_id: number;
        report_id: number | null;
        status: ReportStatus | null;
    },
    onFinish?: () => void,
) {
    if (
        target.report_id !== null &&
        (target.status === 'draft' || target.status === 'returned')
    ) {
        router.visit(`/reports/${target.report_id}/edit`, { onFinish });
        return;
    }

    if (target.report_id !== null) {
        router.visit(`/reports/${target.report_id}`, { onFinish });
        return;
    }

    router.post(
        '/reports',
        {
            terminal_id: target.terminal_id,
            reporting_week_id: weekId,
        },
        { onFinish },
    );
}

function statusDotClass(status: ReportStatus | null): string {
    switch (status) {
        case 'approved':
            return 'bg-emerald-500';
        case 'submitted':
            return 'bg-blue-500';
        case 'draft':
        case 'returned':
            return 'bg-amber-500';
        default:
            return 'bg-muted-foreground/40';
    }
}

export function SupervisorQueueBar({
    queue,
}: {
    queue: SupervisorEncodingQueue | null;
}) {
    useLocale();
    const [openingId, setOpeningId] = useState<number | null>(null);

    if (!queue || queue.terminals.length <= 1) {
        return null;
    }

    const allDone = queue.completed_count === queue.total_count;

    return (
        <section
            aria-label={t('Supervisor terminal queue')}
            className="rounded-xl border bg-card p-3.5 sm:p-4"
        >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-foreground">
                        {queue.supervisor.name}
                    </span>
                    <span
                        className={cn(
                            'inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium tabular-nums',
                            allDone
                                ? 'bg-status-success-bg text-status-success-fg'
                                : 'bg-muted text-muted-foreground',
                        )}
                    >
                        {allDone && (
                            <CheckCircle2
                                className="size-3"
                                aria-hidden="true"
                            />
                        )}
                        {t(':0 of :1 approved', {
                            '0': String(queue.completed_count),
                            '1': String(queue.total_count),
                        })}
                    </span>
                </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
                {queue.terminals.map((item) => (
                    <button
                        key={item.terminal_id}
                        type="button"
                        disabled={item.is_current || openingId !== null}
                        onClick={() => {
                            setOpeningId(item.terminal_id);
                            openQueueTerminal(queue.week_id, item, () =>
                                setOpeningId(null),
                            );
                        }}
                        className={cn(
                            'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition-colors',
                            item.is_current
                                ? 'border-primary bg-primary/10 font-semibold text-primary'
                                : 'border-border bg-background text-foreground hover:border-primary/40 hover:bg-muted/60',
                            openingId === item.terminal_id && 'opacity-60',
                        )}
                    >
                        <span
                            aria-hidden="true"
                            className={cn(
                                'size-2 shrink-0 rounded-full',
                                statusDotClass(item.status),
                            )}
                        />
                        <span>{item.terminal_name}</span>
                    </button>
                ))}
            </div>
        </section>
    );
}
