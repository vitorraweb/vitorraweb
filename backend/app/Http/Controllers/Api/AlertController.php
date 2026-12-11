<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PushSubscription;
use App\Services\Alerts\PushSender;
use App\Support\Alerts;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Console alerts for the signed-in staff member: switch browser alerts on or
 * off in this browser, choose which kinds arrive, and send a test.
 */
class AlertController extends Controller
{
    public function __construct(private readonly PushSender $sender) {}

    public function settings(Request $request): JsonResponse
    {
        $user = $request->user();

        return response()->json(['data' => [
            'public_key' => config('webpush.public_key'),
            'available' => $this->sender->configured(),
            'browsers' => $user->pushSubscriptions()->count(),
            'categories' => collect(Alerts::CATEGORIES)->map(fn ($c, $key) => [
                'key' => $key, 'label' => $c[0], 'on' => Alerts::wantsPush($user, $key),
            ])->values(),
        ]]);
    }

    public function prefs(Request $request): JsonResponse
    {
        $data = $request->validate(['prefs' => ['required', 'array'], 'prefs.*' => ['boolean']]);
        $prefs = collect($data['prefs'])->only(array_keys(Alerts::CATEGORIES))->map(fn ($v) => (bool) $v)->all();
        $request->user()->forceFill(['alert_prefs' => $prefs])->save();

        return $this->settings($request);
    }

    public function subscribe(Request $request): JsonResponse
    {
        $data = $request->validate([
            'endpoint' => ['required', 'url', 'starts_with:https://', 'max:2000'],
            'keys.p256dh' => ['required', 'string', 'max:255'],
            'keys.auth' => ['required', 'string', 'max:255'],
            'content_encoding' => ['nullable', Rule::in(['aes128gcm', 'aesgcm'])],
        ]);
        PushSubscription::updateOrCreate(
            ['endpoint_hash' => hash('sha256', $data['endpoint'])],
            [
                'user_id' => $request->user()->id,
                'endpoint' => $data['endpoint'],
                'public_key' => $data['keys']['p256dh'],
                'auth_token' => $data['keys']['auth'],
                'content_encoding' => $data['content_encoding'] ?? 'aes128gcm',
                'user_agent' => mb_substr((string) $request->userAgent(), 0, 255),
            ],
        );

        return response()->json(['message' => 'Browser alerts are on in this browser.'], 201);
    }

    public function unsubscribe(Request $request): JsonResponse
    {
        $data = $request->validate(['endpoint' => ['required', 'string', 'max:2000']]);
        $request->user()->pushSubscriptions()->where('endpoint_hash', hash('sha256', $data['endpoint']))->delete();

        return response()->json(['message' => 'Browser alerts are off in this browser.']);
    }

    public function test(Request $request): JsonResponse
    {
        $user = $request->user();
        if (! $this->sender->configured() || ! $user->pushSubscriptions()->exists()) {
            return response()->json(['message' => 'Switch browser alerts on first.'], 422);
        }
        $gone = $this->sender->send($user->pushSubscriptions()->get(), [
            'title' => 'Browser alerts are working', 'body' => 'This is how Vitorra console alerts will look.', 'url' => '/admin/profile', 'tag' => 'test',
        ]);
        PushSubscription::whereIn('id', $gone)->delete();

        return response()->json(['message' => 'Test sent. It should appear in a moment.']);
    }
}
