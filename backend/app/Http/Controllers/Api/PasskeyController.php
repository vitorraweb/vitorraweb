<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Mail\FaceIdAdded;
use App\Models\Passkey;
use App\Services\Auth\PasskeyFailed;
use App\Services\Auth\Passkeys;
use App\Services\TwoFactorService;
use App\Support\Audit;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;

/** Profile → Face ID: set it up on this phone (password first), see and remove devices. */
class PasskeyController extends Controller
{
    public function __construct(private readonly Passkeys $passkeys) {}

    public function index(Request $request): JsonResponse
    {
        return response()->json(['data' => $request->user()->passkeys()->latest()->get()->map(fn (Passkey $p) => [
            'id' => $p->id, 'name' => $p->name, 'created_at' => $p->created_at?->toIso8601String(), 'last_used_at' => $p->last_used_at?->toIso8601String(),
        ])]);
    }

    /** Step 1: confirm it is really you (password), then a one-time challenge for the phone. */
    public function options(Request $request): JsonResponse
    {
        $data = $request->validate(['password' => ['required', 'string'], 'code' => ['nullable', 'string', 'max:32']]);
        $user = $request->user();
        abort_unless(in_array($user->role, ['admin', 'ops', 'employee'], true), 403);
        if (! Hash::check($data['password'], $user->password)) {
            return response()->json(['message' => 'That password is not right.', 'errors' => ['password' => ['That password is not right.']]], 422);
        }
        // With the 6-digit code switched on, adding a way in that skips it needs the code too.
        if ($user->hasTwoFactorEnabled()) {
            if (empty($data['code'])) {
                return response()->json(['message' => 'Enter the 6-digit code from your authenticator app.', 'code' => 'two_factor_required', 'errors' => ['code' => ['Enter the 6-digit code from your authenticator app.']]], 422);
            }
            if (! app(TwoFactorService::class)->passesChallenge($user, $data['code'])) {
                return response()->json(['message' => 'That authentication code is not valid.', 'errors' => ['code' => ['That authentication code is not valid.']]], 422);
            }
        }
        if ($user->passkeys()->count() >= 10) {
            return response()->json(['message' => 'You already have 10 devices. Remove one first.'], 422);
        }

        return response()->json(['data' => $this->passkeys->registrationOptions($user)]);
    }

    /** Step 2: the phone's answer, checked and kept. */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'ticket' => ['required', 'string', 'max:64'],
            'credential' => ['required', 'array'],
            'name' => ['nullable', 'string', 'max:80'],
        ]);
        try {
            $passkey = $this->passkeys->register($request->user(), $data['ticket'], $data['credential'], $data['name'] ?? 'This device');
        } catch (PasskeyFailed $e) {
            return response()->json(['message' => $e->getMessage(), 'code' => 'passkey_failed'], 422);
        }
        Audit::log('auth.passkey_added', 'Set up Face ID or a passkey on '.$passkey->name, $request->user());
        try {
            Mail::to($request->user()->email)->send(new FaceIdAdded($request->user(), $passkey->name));
        } catch (\Throwable $e) {
            report($e); // the notice must not undo the set-up
        }

        return response()->json(['data' => ['id' => $passkey->id, 'name' => $passkey->name]], 201);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $passkey = $request->user()->passkeys()->findOrFail($id);
        $passkey->delete();
        Audit::log('auth.passkey_removed', 'Removed Face ID from '.$passkey->name, $request->user());

        return response()->json(['message' => 'Removed. That device can no longer sign in with Face ID.']);
    }
}
