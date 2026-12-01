<?php

namespace App\Modules\Accounts\Enums;

use App\Models\User;

/**
 * The fixed PSI roles. Spatie stores them by `value`; permissions are
 * checked through the gates in AccountsServiceProvider, never by comparing
 * role names in controllers or pages.
 */
enum Role: string
{
    case SuperAdmin = 'super_admin';
    case Admin = 'admin';
    case AccountingAdmin = 'accounting_admin';
    case AccountingStaff = 'accounting_staff';
    case Ceo = 'ceo';
    case GeneralManager = 'general_manager';
    case Coo = 'coo';
    case Supervisor = 'supervisor';

    public function label(): string
    {
        return match ($this) {
            self::SuperAdmin => 'Super Admin',
            self::Admin => 'Operations Admin',
            self::AccountingAdmin => 'Accounting Admin',
            self::AccountingStaff => 'Accounting Staff',
            self::Ceo => 'CEO',
            self::GeneralManager => 'General Manager',
            self::Coo => 'COO',
            self::Supervisor => 'Supervisor',
        };
    }

    /** Management roles can see every terminal's reports but change nothing. */
    public function isManagement(): bool
    {
        return in_array($this, [self::Ceo, self::GeneralManager, self::Coo], true);
    }

    /**
     * Roles that the given actor is allowed to create, edit, deactivate, or reset.
     *
     * @return list<self>
     */
    public static function manageableBy(?User $actor): array
    {
        if ($actor === null) {
            return [];
        }

        if ($actor->hasRoleOf(self::SuperAdmin)) {
            return [
                self::Admin,
                self::AccountingAdmin,
                self::Ceo,
                self::GeneralManager,
                self::Coo,
                self::SuperAdmin,
            ];
        }

        if ($actor->hasRoleOf(self::Admin)) {
            return [self::Supervisor];
        }

        if ($actor->hasRoleOf(self::AccountingAdmin)) {
            return [self::AccountingStaff];
        }

        return [];
    }

    /** @return list<array{value: string, label: string}> */
    public static function optionsFor(?User $actor): array
    {
        return array_map(
            fn (self $role) => ['value' => $role->value, 'label' => $role->label()],
            self::manageableBy($actor),
        );
    }

    /** @return list<array{value: string, label: string}> */
    public static function options(): array
    {
        return array_map(fn (self $role) => ['value' => $role->value, 'label' => $role->label()], self::cases());
    }
}
