<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

/**
 * Extends the session lifetime to 30 days for users who chose "Stay signed in"
 * (via the login `remember` flag or an existing remember-me cookie), while
 * keeping the configured 30-minute idle timeout for unchecked logins.
 */
class ExtendRememberedSession
{
    private const int REMEMBERED_LIFETIME_MINUTES = 43200;

    public function handle(Request $request, Closure $next): Response
    {
        $recallerName = Auth::guard('web')->getRecallerName();
        $isRemembered = $request->cookies->has($recallerName)
            || ($request->isMethod('POST') && $request->routeIs('login.store') && $request->boolean('remember'))
            || ($request->isMethod('POST') && $request->is('login') && $request->boolean('remember'));

        if ($isRemembered) {
            config(['session.lifetime' => self::REMEMBERED_LIFETIME_MINUTES]);
        }

        return $next($request);
    }
}
