import { Head, Link, usePage } from '@inertiajs/react';
import { ScrollText, UserCog } from 'lucide-react';
import Heading from '@/components/heading';
import { Panel } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { t, useLocale } from '@/lib/i18n';

export default function Workspace() {
    useLocale();
    const { manageSystemAccess } = usePage().props.auth.can;
    const title = manageSystemAccess
        ? t('System administration')
        : t('Accounting');

    return (
        <>
            <Head title={title} />
            <main className="grid gap-4 p-4 sm:p-6 lg:px-[3.5%] lg:py-8">
                <Heading title={title} />
                {manageSystemAccess ? (
                    <div className="grid gap-4 md:grid-cols-2">
                        <Panel
                            title={t('User accounts')}
                            description={t(
                                'Create accounts, assign roles, and manage sign-in access.',
                            )}
                        >
                            <Button asChild variant="outline">
                                <Link href="/admin/users">
                                    <UserCog aria-hidden="true" />
                                    {t('Open user accounts')}
                                </Link>
                            </Button>
                        </Panel>
                        <Panel
                            title={t('Audit log')}
                            description={t(
                                'Review changes recorded across the system.',
                            )}
                        >
                            <Button asChild variant="outline">
                                <Link href="/admin/audit-log">
                                    <ScrollText aria-hidden="true" />
                                    {t('Open audit log')}
                                </Link>
                            </Button>
                        </Panel>
                    </div>
                ) : (
                    <Panel title={t('Accounting module pending')}>
                        <p className="text-sm text-muted-foreground">
                            {t(
                                'Your Accounting Admin account is ready for the Accounting module when it launches.',
                            )}
                        </p>
                    </Panel>
                )}
            </main>
        </>
    );
}
