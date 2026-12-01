<?php

use App\Modules\Accounts\Http\Controllers\AuditLogController;
use App\Modules\Accounts\Http\Controllers\NotificationController;
use App\Modules\Accounts\Http\Controllers\PreferencesController;
use App\Modules\Accounts\Http\Controllers\UserAccountController;
use App\Modules\Accounts\Http\Controllers\WorkspaceController;
use Illuminate\Support\Facades\Route;

Route::get('admin/audit-log', AuditLogController::class)->middleware('can:manage-system-access')->name('admin.audit-log');

Route::get('workspace', WorkspaceController::class)->middleware('can:view-system-workspace')->name('workspace');
Route::get('notifications/{notification}', [NotificationController::class, 'open'])->whereUuid('notification')->middleware('can:access-operations')->name('notifications.open');
Route::post('notifications/read-all', [NotificationController::class, 'readAll'])->middleware(['can:access-operations', 'throttle:30,1'])->name('notifications.read-all');

Route::middleware('can:manage-accounts')->prefix('admin/users')->name('admin.users.')->group(function (): void {
    Route::get('/', [UserAccountController::class, 'index'])->name('index');
    Route::get('create', [UserAccountController::class, 'create'])->name('create');
    Route::post('/', [UserAccountController::class, 'store'])->middleware('throttle:20,1')->name('store');
    Route::get('{user}/edit', [UserAccountController::class, 'edit'])->whereNumber('user')->name('edit');
    Route::put('{user}', [UserAccountController::class, 'update'])->whereNumber('user')->middleware('throttle:20,1')->name('update');
    Route::post('{user}/status', [UserAccountController::class, 'status'])->whereNumber('user')->middleware('throttle:20,1')->name('status');
    Route::post('{user}/reset-password', [UserAccountController::class, 'resetPassword'])->whereNumber('user')->middleware('throttle:5,1')->name('reset-password');
});

Route::patch('preferences', [PreferencesController::class, 'update'])->middleware('throttle:60,1')->name('preferences.update');
