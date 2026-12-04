import { t, useLocale } from '@/lib/i18n';
import { Link, type InertiaLinkProps } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function BackLink({
    href,
    label,
}: {
    href: NonNullable<InertiaLinkProps['href']>;
    label: string;
}) {
    useLocale();
    return (
        <Button
            asChild
            variant="outline"
            className="h-8 w-fit shrink-0 px-2.5 text-xs sm:h-9 sm:px-3 sm:text-sm"
        >
            <Link href={href} aria-label={t(label)}>
                <ArrowLeft aria-hidden="true" className="size-3.5 sm:size-4" />
                <span className="sm:hidden">{t('Back')}</span>
                <span className="hidden sm:inline">{t(label)}</span>
            </Link>
        </Button>
    );
}
