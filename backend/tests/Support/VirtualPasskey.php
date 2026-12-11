<?php

namespace Tests\Support;

use CBOR\ByteStringObject;
use CBOR\MapObject;
use CBOR\NegativeIntegerObject;
use CBOR\TextStringObject;
use CBOR\UnsignedIntegerObject;

/**
 * A software stand-in for an iPhone's Face ID passkey: a P-256 key pair that
 * answers WebAuthn create/get ceremonies exactly as a browser would send them.
 */
class VirtualPasskey
{
    private \OpenSSLAsymmetricKey $key;

    public string $credentialId;

    private int $counter = 0;

    public function __construct(private string $rpId = 'vitorra.org', private string $origin = 'https://vitorra.org')
    {
        $this->key = openssl_pkey_new(['private_key_type' => OPENSSL_KEYTYPE_EC, 'curve_name' => 'prime256v1']);
        $this->credentialId = random_bytes(16);
    }

    public static function b64(string $bin): string
    {
        return rtrim(strtr(base64_encode($bin), '+/', '-_'), '=');
    }

    public static function unb64(string $s): string
    {
        return base64_decode(strtr($s, '-_', '+/').str_repeat('=', (4 - strlen($s) % 4) % 4));
    }

    /** The browser's answer to navigator.credentials.create(options). */
    public function create(array $options, ?string $origin = null, bool $verified = true): array
    {
        $client = json_encode(['type' => 'webauthn.create', 'challenge' => $options['challenge'], 'origin' => $origin ?? $this->origin, 'crossOrigin' => false], JSON_UNESCAPED_SLASHES);
        $d = openssl_pkey_get_details($this->key)['ec'];
        $cose = (string) MapObject::create()
            ->add(UnsignedIntegerObject::create(1), UnsignedIntegerObject::create(2))
            ->add(UnsignedIntegerObject::create(3), NegativeIntegerObject::create(-7))
            ->add(NegativeIntegerObject::create(-1), UnsignedIntegerObject::create(1))
            ->add(NegativeIntegerObject::create(-2), ByteStringObject::create(str_pad($d['x'], 32, "\0", STR_PAD_LEFT)))
            ->add(NegativeIntegerObject::create(-3), ByteStringObject::create(str_pad($d['y'], 32, "\0", STR_PAD_LEFT)));
        $flags = 0x01 | ($verified ? 0x04 : 0) | 0x40; // user present, verified, attested data
        $authData = hash('sha256', $this->rpId, true).chr($flags).pack('N', $this->counter)
            .str_repeat("\0", 16).pack('n', strlen($this->credentialId)).$this->credentialId.$cose;
        $attestation = (string) MapObject::create()
            ->add(TextStringObject::create('fmt'), TextStringObject::create('none'))
            ->add(TextStringObject::create('attStmt'), MapObject::create())
            ->add(TextStringObject::create('authData'), ByteStringObject::create($authData));

        return [
            'id' => self::b64($this->credentialId), 'rawId' => self::b64($this->credentialId), 'type' => 'public-key',
            'response' => ['clientDataJSON' => self::b64($client), 'attestationObject' => self::b64($attestation), 'transports' => ['internal']],
        ];
    }

    /** The browser's answer to navigator.credentials.get(options). */
    public function get(array $options, string $userHandle, ?string $origin = null): array
    {
        $this->counter++;
        $client = json_encode(['type' => 'webauthn.get', 'challenge' => $options['challenge'], 'origin' => $origin ?? $this->origin, 'crossOrigin' => false], JSON_UNESCAPED_SLASHES);
        $authData = hash('sha256', $this->rpId, true).chr(0x05).pack('N', $this->counter);
        openssl_sign($authData.hash('sha256', $client, true), $signature, $this->key, OPENSSL_ALGO_SHA256);

        return [
            'id' => self::b64($this->credentialId), 'rawId' => self::b64($this->credentialId), 'type' => 'public-key',
            'response' => ['clientDataJSON' => self::b64($client), 'authenticatorData' => self::b64($authData), 'signature' => self::b64($signature), 'userHandle' => self::b64($userHandle)],
        ];
    }
}
