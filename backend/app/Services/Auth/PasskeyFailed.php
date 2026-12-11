<?php

namespace App\Services\Auth;

/** A passkey ceremony that did not pass; the message is safe to show. */
class PasskeyFailed extends \RuntimeException {}
