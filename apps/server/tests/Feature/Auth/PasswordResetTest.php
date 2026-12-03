<?php

namespace Tests\Feature\Auth;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Fortify\Features;
use Tests\TestCase;

class PasswordResetTest extends TestCase
{
    use RefreshDatabase;

    public function test_self_service_password_reset_is_disabled(): void
    {
        $this->assertFalse(Features::enabled(Features::resetPasswords()));
        $this->get('/forgot-password')->assertNotFound();
        $this->post('/forgot-password', ['email' => 'user@example.test'])->assertNotFound();
        $this->get('/reset-password/some-token')->assertNotFound();
    }
}
