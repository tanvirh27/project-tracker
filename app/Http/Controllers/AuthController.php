<?php

namespace App\Http\Controllers;

use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\RegisterRequest;
use App\Models\Invitation;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class AuthController extends Controller
{
    public function register(RegisterRequest $request): JsonResponse
    {
        $user = User::create($request->safe()->only(['name', 'email', 'password']));

        // Signing up from an invite link joins that workspace straight away.
        $joined = null;
        if ($token = $request->validated('invite_token')) {
            $invitation = Invitation::findByToken($token);
            if ($invitation && $invitation->isPending() && $invitation->matchesEmail($user->email)) {
                $invitation->acceptFor($user);
                $joined = $invitation->workspace->name;
            }
        }

        Auth::guard('web')->login($user);
        $request->session()->regenerate();

        return response()->json($user->toArray() + ['joined_workspace' => $joined], 201);
    }

    public function login(LoginRequest $request): JsonResponse
    {
        if (! Auth::guard('web')->attempt($request->only('email', 'password'), $request->boolean('remember'))) {
            return response()->json(['message' => 'Invalid credentials.'], 401);
        }

        $request->session()->regenerate();

        return response()->json(Auth::guard('web')->user());
    }

    public function logout(Request $request): JsonResponse
    {
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->json(['message' => 'Logged out.']);
    }

    public function user(Request $request): JsonResponse
    {
        return response()->json($request->user());
    }
}
