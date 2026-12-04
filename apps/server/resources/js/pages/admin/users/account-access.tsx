import { t, useLocale } from '@/lib/i18n';
import { Form } from '@inertiajs/react';
import { KeyRound, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { fieldAria, FormField } from '@/components/form-field';
import { PasswordChecklist } from '@/components/password-checklist';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import type { AccountForm } from './form';

/** Actions that change whether someone can sign in, kept apart from the details form. */
export function AccountAccess({
    account,
    returnTo,
}: {
    account: AccountForm;
    returnTo?: string;
}) {
    useLocale();
    return (
        <section className="w-full rounded-xl border bg-card p-5 sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                    <h2 className="text-base font-semibold">
                        {t('Account access')}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                        {t(
                            'Reset a forgotten password or stop this person from signing in. Their past work stays saved either way.',
                        )}
                    </p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
                    {account.role !== 'super_admin' && (
                        <ResetPasswordDialog
                            account={account}
                            returnTo={returnTo}
                        />
                    )}
                    <ConfirmAction
                        action={`/admin/users/${account.id}/status`}
                        fields={{ active: account.active ? '0' : '1' }}
                        trigger={
                            account.active
                                ? t('Deactivate account')
                                : t('Reactivate account')
                        }
                        triggerVariant={account.active ? 'remove' : 'restore'}
                        title={
                            account.active
                                ? t('Deactivate :0?', { '0': account.name })
                                : t('Reactivate :0?', { '0': account.name })
                        }
                        description={
                            account.active
                                ? t(
                                      'They are signed out now and cannot sign in until reactivated.',
                                  )
                                : t(
                                      'They can sign in again with their current password.',
                                  )
                        }
                        confirm={
                            account.active ? t('Deactivate') : t('Reactivate')
                        }
                        destructive={account.active}
                    />
                </div>
            </div>
        </section>
    );
}

function ResetPasswordDialog({
    account,
    returnTo,
}: {
    account: AccountForm;
    returnTo?: string;
}) {
    useLocale();
    const [open, setOpen] = useState(false);
    const [mode, setMode] = useState<'auto' | 'manual'>('auto');
    const [password, setPassword] = useState('');
    const [confirmation, setConfirmation] = useState('');

    function handleOpenChange(nextOpen: boolean) {
        setOpen(nextOpen);
        if (!nextOpen) {
            setMode('auto');
            setPassword('');
            setConfirmation('');
        }
    }

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogTrigger asChild>
                <Button type="button" variant="edit">
                    {t('Reset password')}
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>
                        {t("Reset :0's password?", { '0': account.name })}
                    </DialogTitle>
                    <DialogDescription>
                        {t(
                            'They will be signed out on every device and must set a new password the next time they sign in.',
                        )}
                    </DialogDescription>
                </DialogHeader>
                <Form
                    method="post"
                    action={`/admin/users/${account.id}/reset-password`}
                    onSuccess={() => handleOpenChange(false)}
                >
                    {({ errors, processing }) => (
                        <div className="space-y-4">
                            <input type="hidden" name="mode" value={mode} />
                            {returnTo && (
                                <input
                                    type="hidden"
                                    name="return_to"
                                    value={returnTo}
                                />
                            )}
                            <div
                                role="radiogroup"
                                aria-label={t('Password reset method')}
                                className="grid grid-cols-2 gap-2 rounded-lg bg-muted/60 p-1"
                            >
                                <button
                                    type="button"
                                    role="radio"
                                    aria-checked={mode === 'auto'}
                                    onClick={() => setMode('auto')}
                                    className={cn(
                                        'flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                                        mode === 'auto'
                                            ? 'bg-background text-foreground shadow-xs'
                                            : 'text-muted-foreground hover:text-foreground',
                                    )}
                                >
                                    <Sparkles
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                    {t('Auto-generate')}
                                </button>
                                <button
                                    type="button"
                                    role="radio"
                                    aria-checked={mode === 'manual'}
                                    onClick={() => setMode('manual')}
                                    className={cn(
                                        'flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                                        mode === 'manual'
                                            ? 'bg-background text-foreground shadow-xs'
                                            : 'text-muted-foreground hover:text-foreground',
                                    )}
                                >
                                    <KeyRound
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                    {t('Manual')}
                                </button>
                            </div>

                            {mode === 'auto' ? (
                                <p className="rounded-lg border bg-muted/30 p-3 text-sm text-muted-foreground">
                                    {t(
                                        'A strong 14-character one-time password will be generated and shown once on this page so you can share it privately.',
                                    )}
                                </p>
                            ) : (
                                <div className="space-y-3">
                                    <FormField
                                        id="reset-password"
                                        label={t('Temporary password')}
                                        required
                                        error={errors.password}
                                    >
                                        <PasswordInput
                                            {...fieldAria('reset-password', {
                                                required: true,
                                                error: errors.password,
                                            })}
                                            name="password"
                                            value={password}
                                            onChange={(e) =>
                                                setPassword(e.target.value)
                                            }
                                            autoComplete="new-password"
                                            placeholder={t(
                                                'Enter temporary password',
                                            )}
                                            autoFocus
                                        />
                                    </FormField>
                                    <FormField
                                        id="reset-password-confirmation"
                                        label={t('Confirm password')}
                                        required
                                        error={errors.password_confirmation}
                                    >
                                        <PasswordInput
                                            {...fieldAria(
                                                'reset-password-confirmation',
                                                {
                                                    required: true,
                                                    error: errors.password_confirmation,
                                                },
                                            )}
                                            name="password_confirmation"
                                            value={confirmation}
                                            onChange={(e) =>
                                                setConfirmation(e.target.value)
                                            }
                                            autoComplete="new-password"
                                            placeholder={t(
                                                'Re-enter temporary password',
                                            )}
                                        />
                                    </FormField>
                                    <PasswordChecklist
                                        password={password}
                                        confirmation={confirmation}
                                    />
                                </div>
                            )}

                            {mode === 'auto' && errors.password && (
                                <p
                                    role="alert"
                                    className="text-sm text-destructive"
                                >
                                    {errors.password}
                                </p>
                            )}

                            <DialogFooter>
                                <DialogClose asChild>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        disabled={processing}
                                    >
                                        {t('Cancel')}
                                    </Button>
                                </DialogClose>
                                <Button type="submit" disabled={processing}>
                                    {processing
                                        ? t('Working…')
                                        : t('Reset password')}
                                </Button>
                            </DialogFooter>
                        </div>
                    )}
                </Form>
            </DialogContent>
        </Dialog>
    );
}

function ConfirmAction({
    action,
    fields = {},
    trigger,
    triggerVariant,
    title,
    description,
    confirm,
    destructive = false,
}: {
    action: string;
    fields?: Record<string, string>;
    trigger: string;
    triggerVariant: 'edit' | 'remove' | 'restore';
    title: string;
    description: string;
    confirm: string;
    destructive?: boolean;
}) {
    useLocale();
    const [open, setOpen] = useState(false);

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button type="button" variant={triggerVariant}>
                    {t(trigger)}
                </Button>
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{t(title)}</DialogTitle>
                    <DialogDescription>{t(description)}</DialogDescription>
                </DialogHeader>
                <Form
                    method="post"
                    action={action}
                    onSuccess={() => setOpen(false)}
                >
                    {({ errors, processing }) => (
                        <div className="space-y-4">
                            {Object.entries(fields).map(([name, value]) => (
                                <input
                                    key={name}
                                    type="hidden"
                                    name={name}
                                    value={value}
                                />
                            ))}
                            {errors.status && (
                                <p
                                    role="alert"
                                    className="text-sm text-destructive"
                                >
                                    {errors.status}
                                </p>
                            )}
                            <DialogFooter>
                                <DialogClose asChild>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        disabled={processing}
                                    >
                                        {t('Cancel')}
                                    </Button>
                                </DialogClose>
                                <Button
                                    type="submit"
                                    variant={
                                        destructive ? 'destructive' : 'default'
                                    }
                                    disabled={processing}
                                >
                                    {processing ? t('Working…') : confirm}
                                </Button>
                            </DialogFooter>
                        </div>
                    )}
                </Form>
            </DialogContent>
        </Dialog>
    );
}
