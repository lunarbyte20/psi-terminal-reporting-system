import { t, useLocale } from '@/lib/i18n';
import { Head, Link } from '@inertiajs/react';
import { Eye, Pencil, UserPlus } from 'lucide-react';
import { ArchiveControl } from '@/components/archive-control';
import Heading from '@/components/heading';
import { OneTimePassword } from '@/components/one-time-password';
import { RowAction } from '@/components/row-action';
import { StatusBadge } from '@/components/status-badge';
import { Button } from '@/components/ui/button';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { AccountAccess } from '@/pages/admin/users/account-access';
import type { AccountForm } from '@/pages/admin/users/form';

type TerminalItem = {
    id: number;
    name: string;
    location: string | null;
    archived_at: string | null;
};

export default function SupervisorShow({
    supervisor,
    canManageAccount = false,
    temporaryPassword = null,
    terminals,
}: {
    supervisor: {
        id: number;
        name: string;
        phone: string | null;
        archived: boolean;
        account: AccountForm | null;
    };
    canManageAccount?: boolean;
    temporaryPassword?: string | null;
    terminals: TerminalItem[];
}) {
    useLocale();
    const account = supervisor.account;

    return (
        <>
            <Head title={supervisor.name} />
            <main className="grid w-full grid-cols-1 gap-6 p-4 sm:p-6 lg:px-[3.5%] lg:py-8">
                <Heading
                    title={supervisor.name}
                    badge={
                        <StatusBadge
                            label={
                                supervisor.archived
                                    ? t('Archived')
                                    : t('Active')
                            }
                            tone={supervisor.archived ? 'neutral' : 'success'}
                        />
                    }
                    back={{
                        href: '/admin/supervisors',
                        label: t('Back to supervisors'),
                    }}
                />

                {temporaryPassword && (
                    <div className="w-full">
                        <OneTimePassword password={temporaryPassword} />
                    </div>
                )}

                <section className="rounded-xl border border-t-[3px] border-t-primary bg-card p-5 sm:p-6">
                    <dl className="grid gap-4 sm:grid-cols-2">
                        <div>
                            <dt className="text-sm text-muted-foreground">
                                {t('Mobile number')}
                            </dt>
                            <dd className="font-medium">
                                {supervisor.phone ?? t('Not recorded')}
                            </dd>
                        </div>
                        <div className="space-y-1.5">
                            <dt className="text-sm text-muted-foreground">
                                {t('Sign-in account')}
                            </dt>
                            {account ? (
                                <dd className="flex flex-wrap items-center gap-2">
                                    {canManageAccount ? (
                                        <Link
                                            href={`/admin/users/${account.id}/edit`}
                                            className="font-medium text-primary hover:underline"
                                        >
                                            {account.email}
                                        </Link>
                                    ) : (
                                        <span className="font-medium">
                                            {account.email}
                                        </span>
                                    )}
                                    {account.active ? (
                                        account.awaiting_first_sign_in ? (
                                            <StatusBadge
                                                label={t(
                                                    'Waiting for first sign-in',
                                                )}
                                                tone="warning"
                                            />
                                        ) : (
                                            <StatusBadge
                                                label={t('Active')}
                                                tone="success"
                                            />
                                        )
                                    ) : (
                                        <StatusBadge
                                            label={t('Deactivated')}
                                            tone="neutral"
                                        />
                                    )}
                                </dd>
                            ) : (
                                <dd className="flex flex-wrap items-center gap-2">
                                    <span className="text-muted-foreground">
                                        {t('No account yet.')}
                                    </span>
                                    {canManageAccount &&
                                        !supervisor.archived && (
                                            <Button size="sm" asChild>
                                                <Link
                                                    href={`/admin/users/create?supervisor_id=${supervisor.id}`}
                                                >
                                                    <UserPlus aria-hidden="true" />
                                                    {t(
                                                        'Create sign-in account',
                                                    )}
                                                </Link>
                                            </Button>
                                        )}
                                </dd>
                            )}
                        </div>
                    </dl>
                </section>

                {canManageAccount && account && !account.is_self && (
                    <AccountAccess
                        account={account}
                        returnTo={`/admin/supervisors/${supervisor.id}`}
                    />
                )}

                <section className="space-y-3">
                    <h2 className="text-lg font-semibold">
                        {t('Assigned terminals')}
                    </h2>
                    {terminals.length === 0 ? (
                        <p className="rounded-lg border bg-card p-5 text-sm text-muted-foreground">
                            {t(
                                'No terminals are assigned. Edit a terminal and choose this supervisor.',
                            )}
                        </p>
                    ) : (
                        <div className="overflow-x-auto rounded-lg border bg-card">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>{t('Terminal')}</TableHead>
                                        <TableHead>{t('Status')}</TableHead>
                                        <TableHead>{t('ACTION')}</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {terminals.map((terminal) => (
                                        <TableRow key={terminal.id}>
                                            <TableCell className="font-medium">
                                                {terminal.name}
                                            </TableCell>
                                            <TableCell>
                                                <StatusBadge
                                                    label={
                                                        terminal.archived_at
                                                            ? t('Archived')
                                                            : t('Active')
                                                    }
                                                    tone={
                                                        terminal.archived_at
                                                            ? 'neutral'
                                                            : 'success'
                                                    }
                                                />
                                            </TableCell>
                                            <TableCell>
                                                <RowAction
                                                    href={`/admin/terminals/${terminal.id}`}
                                                    icon={Eye}
                                                    tone="view"
                                                    label={t('View :0', {
                                                        '0': terminal.name,
                                                    })}
                                                />
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    )}
                </section>

                <div className="flex flex-wrap justify-end gap-2">
                    <ArchiveControl
                        variant="button"
                        action={`/admin/supervisors/${supervisor.id}/archive`}
                        name={supervisor.name}
                        archived={supervisor.archived}
                        consequence={t(
                            'They will no longer be offered for terminal assignments. Reports they filed keep their name.',
                        )}
                    />
                    <Button variant="edit" asChild>
                        <Link href={`/admin/supervisors/${supervisor.id}/edit`}>
                            <Pencil aria-hidden="true" />
                            {t('Edit supervisor')}
                        </Link>
                    </Button>
                </div>
            </main>
        </>
    );
}
