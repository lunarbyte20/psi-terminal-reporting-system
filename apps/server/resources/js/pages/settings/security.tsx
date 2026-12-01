import { t, useLocale } from '@/lib/i18n';
import { Form, Head } from '@inertiajs/react';
import { useRef, useState } from 'react';
import SecurityController from '@/actions/App/Http/Controllers/Settings/SecurityController';
import InputError from '@/components/input-error';
import { Panel } from '@/components/page-header';
import { PasswordChecklist } from '@/components/password-checklist';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { edit } from '@/routes/security';

type Props = {
    passwordRules: string;
    mustChangePassword?: boolean;
};

export default function Security(props: Props) {
    useLocale();
    const isFirstTimeSetup = Boolean(props.mustChangePassword);
    const passwordInput = useRef<HTMLInputElement>(null);
    const currentPasswordInput = useRef<HTMLInputElement>(null);
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');

    return (
        <>
            <Head title={t('Security settings')} />
            <h1 className="sr-only">{t('Security settings')}</h1>

            {isFirstTimeSetup && (
                <div className="mb-4 rounded-lg border border-primary/30 bg-primary/5 p-4 text-sm">
                    <p className="font-semibold text-foreground">
                        {t('First-time password setup guide')}
                    </p>
                    <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted-foreground">
                        <li>
                            {t(
                                'Choose a new personal password that meets all requirements below and enter it again in Confirm password.',
                            )}
                        </li>
                        <li>
                            {t(
                                'Click Save to finish setup and go straight to your dashboard.',
                            )}
                        </li>
                    </ol>
                </div>
            )}

            <Panel
                title={
                    isFirstTimeSetup
                        ? t('Set your new password')
                        : t('Update password')
                }
                description={
                    isFirstTimeSetup
                        ? t(
                              'Replace your temporary password with a personal password only you know.',
                          )
                        : t(
                              'Ensure your account is using a long, random password to stay secure',
                          )
                }
            >
                <Form
                    {...SecurityController.update.form()}
                    options={{
                        preserveScroll: true,
                    }}
                    resetOnError={[
                        'password',
                        'password_confirmation',
                        'current_password',
                    ]}
                    resetOnSuccess
                    onSuccess={() => {
                        setCurrentPassword('');
                        setNewPassword('');
                        setConfirmPassword('');
                    }}
                    onError={(errors) => {
                        setCurrentPassword('');
                        setNewPassword('');
                        setConfirmPassword('');
                        if (errors.password) {
                            passwordInput.current?.focus();
                        }

                        if (errors.current_password) {
                            currentPasswordInput.current?.focus();
                        }
                    }}
                    className="space-y-5"
                >
                    {({ errors, processing }) => (
                        <>
                            <div
                                className={cn(
                                    'grid grid-cols-1 gap-4',
                                    isFirstTimeSetup
                                        ? 'md:grid-cols-2'
                                        : 'md:grid-cols-3',
                                )}
                            >
                                {!isFirstTimeSetup && (
                                    <div className="grid gap-2">
                                        <Label htmlFor="current_password">
                                            {t('Current password')}
                                        </Label>
                                        <PasswordInput
                                            id="current_password"
                                            ref={currentPasswordInput}
                                            name="current_password"
                                            value={currentPassword}
                                            onChange={(e) =>
                                                setCurrentPassword(
                                                    e.target.value,
                                                )
                                            }
                                            className="block w-full"
                                            autoComplete="current-password"
                                            placeholder={t('Current password')}
                                        />
                                        <InputError
                                            message={errors.current_password}
                                        />
                                    </div>
                                )}

                                <div className="grid gap-2">
                                    <Label htmlFor="password">
                                        {t('New password')}
                                    </Label>
                                    <PasswordInput
                                        id="password"
                                        ref={passwordInput}
                                        name="password"
                                        value={newPassword}
                                        onChange={(e) =>
                                            setNewPassword(e.target.value)
                                        }
                                        className="block w-full"
                                        autoComplete="new-password"
                                        autoFocus={isFirstTimeSetup}
                                        placeholder={t('New password')}
                                        passwordrules={props.passwordRules}
                                    />
                                    <InputError message={errors.password} />
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="password_confirmation">
                                        {t('Confirm password')}
                                    </Label>
                                    <PasswordInput
                                        id="password_confirmation"
                                        name="password_confirmation"
                                        value={confirmPassword}
                                        onChange={(e) =>
                                            setConfirmPassword(e.target.value)
                                        }
                                        className="block w-full"
                                        autoComplete="new-password"
                                        placeholder={t('Confirm password')}
                                        passwordrules={props.passwordRules}
                                    />
                                    <InputError
                                        message={errors.password_confirmation}
                                    />
                                </div>
                            </div>

                            <PasswordChecklist
                                password={newPassword}
                                confirmation={confirmPassword}
                                currentPassword={
                                    isFirstTimeSetup
                                        ? undefined
                                        : currentPassword
                                }
                            />

                            <div className="flex items-center justify-end border-t pt-4">
                                <Button
                                    disabled={processing}
                                    data-test="update-password-button"
                                >
                                    {t('Save')}
                                </Button>
                            </div>
                        </>
                    )}
                </Form>
            </Panel>
        </>
    );
}

Security.layout = {
    breadcrumbs: [
        {
            title: 'Security settings',
            href: edit(),
        },
    ],
};
