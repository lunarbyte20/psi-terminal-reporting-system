import { t, useLocale } from '@/lib/i18n';
import { Form, Head } from '@inertiajs/react';
import { KeyRound, Sparkles } from 'lucide-react';
import { useState } from 'react';
import Heading from '@/components/heading';
import {
    fieldAria,
    FormActions,
    FormField,
    FormSection,
    RequiredLegend,
} from '@/components/form-field';
import { OneTimePassword } from '@/components/one-time-password';
import { PasswordChecklist } from '@/components/password-checklist';
import PasswordInput from '@/components/password-input';
import { SearchableSelect } from '@/components/searchable-select';
import { StatusBadge } from '@/components/status-badge';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import type { NamedRecord, Option } from '@/types';
import { AccountAccess } from './account-access';

export type AccountForm = {
    id: number;
    name: string;
    email: string;
    role: string | null;
    supervisor_id: number | null;
    active: boolean;
    awaiting_first_sign_in: boolean;
    is_self: boolean;
};

export default function UserAccountFormPage({
    account,
    roles,
    supervisors,
    preselectedSupervisorId = null,
    temporaryPassword,
}: {
    account: AccountForm | null;
    roles: Option[];
    supervisors: NamedRecord[];
    preselectedSupervisorId?: number | null;
    temporaryPassword: string | null;
}) {
    useLocale();
    const initialSupervisorId = account?.supervisor_id
        ? String(account.supervisor_id)
        : preselectedSupervisorId
          ? String(preselectedSupervisorId)
          : '';
    const preselectedSupervisor = preselectedSupervisorId
        ? supervisors.find((s) => s.id === preselectedSupervisorId)
        : undefined;
    const [name, setName] = useState(
        account?.name ?? preselectedSupervisor?.name ?? '',
    );
    const [role, setRole] = useState(account?.role ?? roles[0]?.value ?? '');
    const [supervisorId, setSupervisorId] = useState(initialSupervisorId);
    const [passwordMode, setPasswordMode] = useState<'auto' | 'manual'>('auto');
    const [password, setPassword] = useState('');
    const [passwordConfirmation, setPasswordConfirmation] = useState('');
    const title = account ? account.name : t('Add account');
    const singleRoleOption = roles.length === 1 ? roles[0] : null;
    const supervisorFirst = !account && role === 'supervisor';

    function handleSupervisorChange(nextId: string) {
        const previousMatch = supervisors.find(
            (s) => String(s.id) === supervisorId,
        );
        setSupervisorId(nextId);
        const match = supervisors.find((s) => String(s.id) === nextId);
        if (
            match &&
            (name.trim() === '' ||
                (previousMatch && name.trim() === previousMatch.name))
        ) {
            setName(match.name);
        }
    }

    return (
        <>
            <Head title={t(title)} />
            <main className="grid w-full grid-cols-1 gap-6 p-4 pb-32 sm:p-6 sm:pb-32 lg:px-[3.5%] lg:py-8 lg:pb-32">
                <Heading
                    title={t(title)}
                    description={
                        account
                            ? account.email
                            : t(
                                  'Create a sign-in account. A temporary password is generated for you to share.',
                              )
                    }
                    badge={
                        account &&
                        (account.active ? (
                            account.awaiting_first_sign_in ? (
                                <StatusBadge
                                    label={t('Waiting for first sign-in')}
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
                        ))
                    }
                    back={{
                        href: '/admin/users',
                        label: t('Back to accounts'),
                    }}
                />

                {temporaryPassword && (
                    <div className="w-full">
                        <OneTimePassword password={temporaryPassword} />
                    </div>
                )}

                <Form
                    action={
                        account ? `/admin/users/${account.id}` : '/admin/users'
                    }
                    method={account ? 'put' : 'post'}
                    className="w-full space-y-5"
                    disableWhileProcessing
                >
                    {({ errors, processing }) => (
                        <>
                            <RequiredLegend />
                            <FormSection title={t('Account details')}>
                                {supervisorFirst && (
                                    <FormField
                                        id="supervisor_id"
                                        label={t('Supervisor record')}
                                        required
                                        hint={t(
                                            'Choose the supervisor first — Full name fills in automatically. Only supervisors without an account are listed.',
                                        )}
                                        error={errors.supervisor_id}
                                    >
                                        <SearchableSelect
                                            id="supervisor_id"
                                            value={supervisorId}
                                            onChange={handleSupervisorChange}
                                            options={supervisors.map(
                                                (supervisor) => ({
                                                    value: String(
                                                        supervisor.id,
                                                    ),
                                                    label: supervisor.name,
                                                }),
                                            )}
                                            placeholder={t(
                                                'Choose a supervisor',
                                            )}
                                            searchPlaceholder="Search supervisors"
                                            emptyText="No supervisor without an account matches"
                                            invalid={Boolean(
                                                errors.supervisor_id,
                                            )}
                                            describedBy="supervisor_id-hint"
                                        />
                                        <input
                                            type="hidden"
                                            name="supervisor_id"
                                            value={supervisorId}
                                        />
                                    </FormField>
                                )}
                                <FormField
                                    id="name"
                                    label={t('Full name')}
                                    required
                                    error={errors.name}
                                >
                                    <Input
                                        {...fieldAria('name', {
                                            required: true,
                                            error: errors.name,
                                        })}
                                        name="name"
                                        value={name}
                                        onChange={(e) =>
                                            setName(e.target.value)
                                        }
                                        maxLength={120}
                                        autoComplete="off"
                                    />
                                </FormField>
                                <FormField
                                    id="email"
                                    label={t('Email address')}
                                    required
                                    hint={t(
                                        'The person signs in with this address.',
                                    )}
                                    error={errors.email}
                                >
                                    <Input
                                        {...fieldAria('email', {
                                            required: true,
                                            hint: true,
                                            error: errors.email,
                                        })}
                                        name="email"
                                        type="email"
                                        defaultValue={account?.email}
                                        maxLength={255}
                                        autoComplete="off"
                                    />
                                </FormField>
                                {singleRoleOption ? (
                                    <div className="space-y-1.5">
                                        <p className="text-sm font-medium">
                                            {t('Role')}
                                        </p>
                                        <div className="flex h-9 items-center rounded-md border bg-muted/40 px-3 text-sm text-muted-foreground">
                                            {t(singleRoleOption.label)}
                                        </div>
                                        <input
                                            type="hidden"
                                            name="role"
                                            value={singleRoleOption.value}
                                        />
                                    </div>
                                ) : (
                                    <FormField
                                        id="role"
                                        label={t('Role')}
                                        required
                                        hint={
                                            account?.is_self
                                                ? t(
                                                      'You cannot change your own role.',
                                                  )
                                                : t(undefined)
                                        }
                                        error={errors.role}
                                    >
                                        <Select
                                            value={role}
                                            onValueChange={setRole}
                                            disabled={account?.is_self}
                                        >
                                            <SelectTrigger
                                                {...fieldAria('role', {
                                                    required: true,
                                                    hint: account?.is_self,
                                                    error: errors.role,
                                                })}
                                                className="w-full"
                                            >
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {roles.map((option) => (
                                                    <SelectItem
                                                        key={option.value}
                                                        value={option.value}
                                                    >
                                                        {t(option.label)}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                        <input
                                            type="hidden"
                                            name="role"
                                            value={role}
                                        />
                                    </FormField>
                                )}
                                {!supervisorFirst && role === 'supervisor' && (
                                    <FormField
                                        id="supervisor_id"
                                        label={t('Supervisor record')}
                                        required
                                        hint={t(
                                            'Links this account to the terminals assigned to that supervisor. Only supervisors without an account are listed.',
                                        )}
                                        error={errors.supervisor_id}
                                    >
                                        <SearchableSelect
                                            id="supervisor_id"
                                            value={supervisorId}
                                            onChange={handleSupervisorChange}
                                            options={supervisors.map(
                                                (supervisor) => ({
                                                    value: String(
                                                        supervisor.id,
                                                    ),
                                                    label: supervisor.name,
                                                }),
                                            )}
                                            placeholder={t(
                                                'Choose a supervisor',
                                            )}
                                            searchPlaceholder="Search supervisors"
                                            emptyText="No supervisor without an account matches"
                                            invalid={Boolean(
                                                errors.supervisor_id,
                                            )}
                                            describedBy="supervisor_id-hint"
                                        />
                                        <input
                                            type="hidden"
                                            name="supervisor_id"
                                            value={supervisorId}
                                        />
                                    </FormField>
                                )}
                                {!account && (
                                    <div className="space-y-3 border-t pt-4">
                                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                                            <div>
                                                <p className="text-sm font-medium">
                                                    {t('Temporary password')}
                                                </p>
                                                <p className="text-xs text-muted-foreground">
                                                    {t(
                                                        'Auto-generate a strong password or enter one manually. They will replace it at first sign-in.',
                                                    )}
                                                </p>
                                            </div>
                                            <input
                                                type="hidden"
                                                name="password_mode"
                                                value={passwordMode}
                                            />
                                            <div
                                                role="radiogroup"
                                                aria-label={t(
                                                    'Temporary password method',
                                                )}
                                                className="grid shrink-0 grid-cols-2 gap-1.5 rounded-lg bg-muted/60 p-1"
                                            >
                                                <button
                                                    type="button"
                                                    role="radio"
                                                    aria-checked={
                                                        passwordMode === 'auto'
                                                    }
                                                    onClick={() =>
                                                        setPasswordMode('auto')
                                                    }
                                                    className={cn(
                                                        'flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                                                        passwordMode === 'auto'
                                                            ? 'bg-background text-foreground shadow-xs'
                                                            : 'text-muted-foreground hover:text-foreground',
                                                    )}
                                                >
                                                    <Sparkles
                                                        className="size-3.5"
                                                        aria-hidden="true"
                                                    />
                                                    {t('Auto-generate')}
                                                </button>
                                                <button
                                                    type="button"
                                                    role="radio"
                                                    aria-checked={
                                                        passwordMode ===
                                                        'manual'
                                                    }
                                                    onClick={() =>
                                                        setPasswordMode(
                                                            'manual',
                                                        )
                                                    }
                                                    className={cn(
                                                        'flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                                                        passwordMode ===
                                                            'manual'
                                                            ? 'bg-background text-foreground shadow-xs'
                                                            : 'text-muted-foreground hover:text-foreground',
                                                    )}
                                                >
                                                    <KeyRound
                                                        className="size-3.5"
                                                        aria-hidden="true"
                                                    />
                                                    {t('Manual')}
                                                </button>
                                            </div>
                                        </div>

                                        {passwordMode === 'manual' && (
                                            <div className="space-y-3">
                                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                                    <FormField
                                                        id="create-password"
                                                        label={t(
                                                            'Temporary password',
                                                        )}
                                                        required
                                                        error={errors.password}
                                                    >
                                                        <PasswordInput
                                                            {...fieldAria(
                                                                'create-password',
                                                                {
                                                                    required: true,
                                                                    error: errors.password,
                                                                },
                                                            )}
                                                            name="password"
                                                            value={password}
                                                            onChange={(e) =>
                                                                setPassword(
                                                                    e.target
                                                                        .value,
                                                                )
                                                            }
                                                            autoComplete="new-password"
                                                            placeholder={t(
                                                                'Enter temporary password',
                                                            )}
                                                        />
                                                    </FormField>
                                                    <FormField
                                                        id="create-password-confirmation"
                                                        label={t(
                                                            'Confirm password',
                                                        )}
                                                        required
                                                        error={
                                                            errors.password_confirmation
                                                        }
                                                    >
                                                        <PasswordInput
                                                            {...fieldAria(
                                                                'create-password-confirmation',
                                                                {
                                                                    required: true,
                                                                    error: errors.password_confirmation,
                                                                },
                                                            )}
                                                            name="password_confirmation"
                                                            value={
                                                                passwordConfirmation
                                                            }
                                                            onChange={(e) =>
                                                                setPasswordConfirmation(
                                                                    e.target
                                                                        .value,
                                                                )
                                                            }
                                                            autoComplete="new-password"
                                                            placeholder={t(
                                                                'Re-enter temporary password',
                                                            )}
                                                        />
                                                    </FormField>
                                                </div>
                                                <PasswordChecklist
                                                    password={password}
                                                    confirmation={
                                                        passwordConfirmation
                                                    }
                                                />
                                            </div>
                                        )}
                                    </div>
                                )}
                            </FormSection>
                            <FormActions
                                fixed
                                cancelHref="/admin/users"
                                submitLabel={
                                    account
                                        ? t('Save changes')
                                        : t('Create account')
                                }
                                processing={processing}
                                processingLabel={
                                    account
                                        ? t('Saving changes…')
                                        : t('Creating account…')
                                }
                            />
                        </>
                    )}
                </Form>

                {account && !account.is_self && (
                    <AccountAccess account={account} />
                )}
            </main>
        </>
    );
}
