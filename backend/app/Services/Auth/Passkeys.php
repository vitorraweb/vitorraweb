<?php

namespace App\Services\Auth;

use App\Models\Passkey;
use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;
use Symfony\Component\Serializer\Encoder\JsonEncode;
use Symfony\Component\Serializer\Normalizer\AbstractObjectNormalizer;
use Symfony\Component\Serializer\SerializerInterface;
use Webauthn\AttestationStatement\AttestationStatementSupportManager;
use Webauthn\AuthenticatorAssertionResponse;
use Webauthn\AuthenticatorAssertionResponseValidator;
use Webauthn\AuthenticatorAttestationResponse;
use Webauthn\AuthenticatorAttestationResponseValidator;
use Webauthn\AuthenticatorSelectionCriteria;
use Webauthn\CeremonyStep\CeremonyStepManagerFactory;
use Webauthn\CredentialRecord;
use Webauthn\Denormalizer\WebauthnSerializerFactory;
use Webauthn\PublicKeyCredential;
use Webauthn\PublicKeyCredentialCreationOptions;
use Webauthn\PublicKeyCredentialDescriptor;
use Webauthn\PublicKeyCredentialParameters;
use Webauthn\PublicKeyCredentialRequestOptions;
use Webauthn\PublicKeyCredentialRpEntity;
use Webauthn\PublicKeyCredentialUserEntity;

/**
 * Face ID / fingerprint sign-in (WebAuthn passkeys), built on web-auth/webauthn-lib.
 *
 * The private key never leaves the phone; we keep the public key and a counter.
 * Each ceremony gets a one-time ticket: the options are kept server-side for two
 * minutes and pulled (deleted) when the answer comes back, so a challenge can be
 * used once only. User verification (Face ID, fingerprint or the phone's code)
 * is required, which is why a passkey sign-in stands in for the 6-digit code.
 */
class Passkeys
{
    private ?SerializerInterface $serializer = null;

    private function serializer(): SerializerInterface
    {
        return $this->serializer ??= (new WebauthnSerializerFactory(AttestationStatementSupportManager::create()))->create();
    }

    private function json(object $o): string
    {
        return $this->serializer()->serialize($o, 'json', [
            AbstractObjectNormalizer::SKIP_NULL_VALUES => true,
            JsonEncode::OPTIONS => JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES,
        ]);
    }

    private function ceremonies(): CeremonyStepManagerFactory
    {
        $f = new CeremonyStepManagerFactory;
        $f->setAllowedOrigins(config('passkeys.origins'));

        return $f;
    }

    private function rpId(): string
    {
        return (string) config('passkeys.rp_id');
    }

    /** A stable, opaque handle for a person (no email or id on the device). */
    public static function userHandle(User $user): string
    {
        return hash_hmac('sha256', 'passkey-user:'.$user->id, (string) config('app.key'), true);
    }

    /** @return array{ticket: string, options: array} */
    public function registrationOptions(User $user): array
    {
        $options = PublicKeyCredentialCreationOptions::create(
            rp: PublicKeyCredentialRpEntity::create((string) config('passkeys.rp_name'), $this->rpId()),
            user: PublicKeyCredentialUserEntity::create($user->email, self::userHandle($user), $user->name),
            challenge: random_bytes(32),
            pubKeyCredParams: [PublicKeyCredentialParameters::createPk(-7), PublicKeyCredentialParameters::createPk(-257)],
            authenticatorSelection: AuthenticatorSelectionCriteria::create(
                authenticatorAttachment: AuthenticatorSelectionCriteria::AUTHENTICATOR_ATTACHMENT_PLATFORM,
                userVerification: AuthenticatorSelectionCriteria::USER_VERIFICATION_REQUIREMENT_REQUIRED,
                residentKey: AuthenticatorSelectionCriteria::RESIDENT_KEY_REQUIREMENT_REQUIRED,
            ),
            attestation: PublicKeyCredentialCreationOptions::ATTESTATION_CONVEYANCE_PREFERENCE_NONE,
            excludeCredentials: $user->passkeys()->get()->map(fn (Passkey $p) => PublicKeyCredentialDescriptor::create(
                PublicKeyCredentialDescriptor::CREDENTIAL_TYPE_PUBLIC_KEY, $this->b64d($p->credential_id)))->all(),
            timeout: config('passkeys.timeout') * 1000,
        );

        return $this->remember('create', $user->id, $options);
    }

    /** Check the phone's answer and keep the new passkey. */
    public function register(User $user, string $ticket, array $credential, string $name): Passkey
    {
        $options = $this->recall('create', $ticket, $user->id, PublicKeyCredentialCreationOptions::class);
        $pkc = $this->credential($credential);
        if (! $pkc->response instanceof AuthenticatorAttestationResponse) {
            throw new PasskeyFailed('That was not a new passkey.');
        }
        try {
            $record = AuthenticatorAttestationResponseValidator::create($this->ceremonies()->creationCeremony())
                ->check($pkc->response, $options, $this->rpId());
        } catch (\Throwable $e) {
            throw new PasskeyFailed('Face ID could not be set up on this device.', previous: $e);
        }
        $id = $this->b64($record->publicKeyCredentialId);

        if (Passkey::where('credential_hash', hash('sha256', $id))->exists()) {
            throw new PasskeyFailed('Face ID is already set up on this device.');
        }
        try {
            return $user->passkeys()->create([
                'name' => Str::limit(trim($name) ?: 'This device', 80, ''),
                'credential_id' => $id, 'credential_hash' => hash('sha256', $id),
                'record' => $this->json($record),
            ]);
        } catch (QueryException) {
            throw new PasskeyFailed('Face ID is already set up on this device.');
        }
    }

    /** @return array{ticket: string, options: array} */
    public function loginOptions(): array
    {
        $options = PublicKeyCredentialRequestOptions::create(
            challenge: random_bytes(32),
            rpId: $this->rpId(),
            userVerification: PublicKeyCredentialRequestOptions::USER_VERIFICATION_REQUIREMENT_REQUIRED,
            timeout: config('passkeys.timeout') * 1000,
        );

        return $this->remember('get', 0, $options);
    }

    /** Check a sign-in answer; returns the passkey (and so the person) it belongs to. */
    public function verifyLogin(string $ticket, array $credential): Passkey
    {
        $options = $this->recall('get', $ticket, 0, PublicKeyCredentialRequestOptions::class);
        $pkc = $this->credential($credential);
        if (! $pkc->response instanceof AuthenticatorAssertionResponse) {
            throw new PasskeyFailed('That was not a sign-in.');
        }
        $id = $this->b64($pkc->rawId);
        $passkey = Passkey::with('user')->where('credential_hash', hash('sha256', $id))->first();
        if (! $passkey || ! $passkey->user) {
            throw new PasskeyFailed('Face ID sign-in could not be checked. Try again or use your password.');
        }
        $record = $this->serializer()->deserialize($passkey->record, CredentialRecord::class, 'json');
        try {
            $updated = AuthenticatorAssertionResponseValidator::create($this->ceremonies()->requestCeremony())
                ->check($record, $pkc->response, $options, $this->rpId(), self::userHandle($passkey->user));
        } catch (\Throwable $e) {
            throw new PasskeyFailed('Face ID sign-in could not be checked. Try again or use your password.', previous: $e);
        }
        $passkey->update(['record' => $this->json($updated), 'last_used_at' => now()]);

        return $passkey;
    }

    private function credential(array $credential): PublicKeyCredential
    {
        try {
            return $this->serializer()->deserialize(json_encode($credential, JSON_THROW_ON_ERROR), PublicKeyCredential::class, 'json');
        } catch (\Throwable $e) {
            throw new PasskeyFailed('The answer from this device could not be read.', previous: $e);
        }
    }

    /** @return array{ticket: string, options: array} */
    private function remember(string $kind, int $userId, object $options): array
    {
        $ticket = Str::random(48);
        $json = $this->json($options);
        Cache::put("passkey:{$kind}:{$ticket}", ['user' => $userId, 'options' => $json], config('passkeys.timeout'));

        return ['ticket' => $ticket, 'options' => json_decode($json, true, flags: JSON_THROW_ON_ERROR)];
    }

    /** @template T @param class-string<T> $class @return T */
    private function recall(string $kind, string $ticket, int $userId, string $class): object
    {
        // One use only, even for two answers arriving at the same moment: the lock is
        // taken once and never released (it expires with the ticket).
        if (! Cache::lock("passkey-used:{$kind}:{$ticket}", (int) config('passkeys.timeout'))->get()) {
            throw new PasskeyFailed('That took too long. Please try again.');
        }
        $saved = Cache::pull("passkey:{$kind}:{$ticket}");
        if (! $saved || (int) $saved['user'] !== $userId) {
            throw new PasskeyFailed('That took too long. Please try again.');
        }

        return $this->serializer()->deserialize($saved['options'], $class, 'json');
    }

    private function b64(string $bin): string
    {
        return rtrim(strtr(base64_encode($bin), '+/', '-_'), '=');
    }

    private function b64d(string $s): string
    {
        return base64_decode(strtr($s, '-_', '+/').str_repeat('=', (4 - strlen($s) % 4) % 4), true) ?: '';
    }
}
