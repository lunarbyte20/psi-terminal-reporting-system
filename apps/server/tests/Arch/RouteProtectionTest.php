<?php

namespace Tests\Arch;

use App\Support\Modules\ModuleServiceProvider;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

/** Every module route requires sign-in, a verified and active account, and a replaced temporary password. */
class RouteProtectionTest extends TestCase
{
    public function test_module_routes_are_never_public(): void
    {
        $checked = 0;
        foreach (Route::getRoutes() as $route) {
            $action = $route->getActionName();
            if (! str_starts_with($action, 'App\\Modules\\')) {
                continue;
            }

            $middleware = $route->gatherMiddleware();
            foreach (ModuleServiceProvider::PROTECTED_MIDDLEWARE as $required) {
                $this->assertContains($required, $middleware, "{$route->uri()} is missing {$required}");
            }
            $checked++;
        }

        $this->assertGreaterThan(30, $checked);
    }

    public function test_administration_routes_require_the_appropriate_access(): void
    {
        foreach (Route::getRoutes() as $route) {
            $name = $route->getName() ?? '';
            if (str_starts_with($name, 'admin.')) {
                $expected = match (true) {
                    $name === 'admin.audit-log' => 'can:manage-system-access',
                    str_starts_with($name, 'admin.users.') => 'can:manage-accounts',
                    default => 'can:administer',
                };
                $this->assertContains($expected, $route->gatherMiddleware(), $name);
            }
        }
    }

    public function test_operational_modules_require_operational_access(): void
    {
        foreach (Route::getRoutes() as $route) {
            $action = $route->getActionName();
            $module = explode('\\', $action)[2] ?? '';
            if (str_starts_with($action, 'App\\Modules\\')
                && in_array($module, ['Reporting', 'Terminals', 'Issues', 'Evaluations'], true)
                && $route->getName() !== 'dashboard') {
                $this->assertContains('can:access-operations', $route->gatherMiddleware(), $route->uri());
            }
        }
    }

    public function test_write_routes_are_rate_limited(): void
    {
        foreach (Route::getRoutes() as $route) {
            if (! str_starts_with($route->getActionName(), 'App\\Modules\\') || in_array('GET', $route->methods(), true)) {
                continue;
            }

            $this->assertTrue(
                collect($route->gatherMiddleware())->contains(fn ($entry) => is_string($entry) && str_starts_with($entry, 'throttle:')),
                "{$route->uri()} has no rate limit",
            );
        }
    }
}
