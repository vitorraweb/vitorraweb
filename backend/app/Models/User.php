<?php

namespace App\Models;

use App\Mail\PasswordResetMail;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    protected $fillable = [
        'name',
        'email',
        'password',
        'role',
        'phone',
        'company',
        'country',
        'department',
        'supervisor_id',
        'job_title',
        'job_description',
        'start_date',
        'staff_status',
        'leave_entitlement_days',
        'permissions',
        'documents',
        'notes',
        'email_signature',
        'microsoft_email',
        'employment_type',
        'contract_end_date',
        'date_of_birth',
        'emergency_contact_name',
        'emergency_contact_phone',
        'emergency_contact_relation',
    ];

    protected $hidden = [
        'password',
        'remember_token',
        'two_factor_secret',
        'two_factor_recovery_codes',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password'          => 'hashed',
            'start_date'             => 'date:Y-m-d',
            'contract_end_date'      => 'date:Y-m-d',
            'date_of_birth'          => 'date:Y-m-d',
            'permissions'            => 'array',
            'alert_prefs'            => 'array',
            'documents'              => 'array',
            'leave_entitlement_days' => 'integer',
            // Compared with `===` against another user's id when deciding who
            // may review a report/leave request — must not arrive as a string.
            'supervisor_id'          => 'integer',
            'two_factor_secret'         => 'encrypted',
            'two_factor_recovery_codes' => 'encrypted:array',
            'two_factor_confirmed_at'   => 'datetime',
        ];
    }

    /** Whether app-based two-factor is fully set up and active for this user. */
    public function hasTwoFactorEnabled(): bool
    {
        return ! is_null($this->two_factor_secret) && ! is_null($this->two_factor_confirmed_at);
    }

    /**
     * Overrides Laravel's default (which links to a Blade route that doesn't
     * exist in this API-only app) to email a link into the right frontend
     * portal for this user's role, via the project's normal Mailable pattern.
     */
    public function sendPasswordResetNotification($token): void
    {
        $origin = rtrim((string) config('services.frontend.url'), '/');
        $role   = strtolower((string) $this->role);
        $path   = match (true) {
            in_array($role, ['admin', 'ops'], true) => '/admin/reset-password',
            $role === 'employee'                    => '/staff/reset-password',
            default                                 => '/account/reset-password',
        };
        $url = $origin.$path.'?token='.$token.'&email='.urlencode($this->email);

        Mail::to($this)->send(new PasswordResetMail($this, $url));
    }

    public function isAdmin(): bool { return $this->role === 'admin'; }
    public function isOps(): bool   { return in_array($this->role, ['admin', 'ops']); }

    /** Anyone on the Vitorra team (gets the staff self-service portal). */
    public function isStaff(): bool { return in_array($this->role, ['admin', 'ops', 'employee'], true); }

    /** The person this staff member reports to. */
    public function supervisor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'supervisor_id');
    }

    /** Direct reports — staff who report to this person. */
    public function reports(): HasMany
    {
        return $this->hasMany(User::class, 'supervisor_id');
    }

    /** Private HR documents (contract, ID, etc.). */
    public function staffDocuments(): HasMany
    {
        return $this->hasMany(StaffDocument::class);
    }

    /** Leave requests submitted by this staff member. */
    public function leaveRequests(): HasMany
    {
        return $this->hasMany(LeaveRequest::class);
    }

    /** Monthly work reports authored by this staff member. */
    public function monthlyReports(): HasMany
    {
        return $this->hasMany(MonthlyReport::class);
    }

    /**
     * The operational admin modules this user may access. Admins get all;
     * otherwise an explicit per-person override wins, falling back to the
     * department default. "dashboard" is always included.
     *
     * @return array<int, string>
     */
    public function effectivePermissions(): array
    {
        $all = array_keys(config('admin_modules.modules', []));

        if ($this->isAdmin()) {
            return $all;
        }

        $perms = is_array($this->permissions)
            ? $this->permissions
            : (config('admin_modules.departments.'.$this->department) ?? []);

        $perms[] = 'dashboard';

        // Sanitise to known modules (drops anything stale/unknown).
        return array_values(array_intersect($all, array_unique($perms)));
    }

    /** Whether this user can access a given operational module. */
    /** Browsers this person switched console alerts on in. */
    public function passkeys()
    {
        return $this->hasMany(Passkey::class);
    }

    public function pushSubscriptions(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(PushSubscription::class);
    }

    public function canModule(string $module): bool
    {
        return $this->isAdmin() || in_array($module, $this->effectivePermissions(), true);
    }

    /**
     * The address Teams knows this person by: their Microsoft 365 email if
     * set, otherwise their login when it is on a Microsoft 365 domain
     * (vitorra.org). Null when we don't know one — "Chat in Teams" hides.
     */
    public function teamsEmail(): ?string
    {
        if (filled($this->microsoft_email)) {
            return mb_strtolower($this->microsoft_email);
        }
        $email = mb_strtolower((string) $this->email);
        $domain = substr(strrchr($email, '@') ?: '', 1);

        return $domain !== '' && in_array($domain, config('teams.m365_domains', []), true) ? $email : null;
    }

    /** Identity payload returned to the client (admin nav gates on this). */
    public function toAuthArray(): array
    {
        return array_merge(
            $this->only(['id', 'name', 'email', 'role', 'department', 'job_title', 'staff_status', 'email_signature']),
            [
                'permissions'        => $this->effectivePermissions(),
                'two_factor_enabled' => $this->hasTwoFactorEnabled(),
                'teams_email'        => $this->teamsEmail(),
            ],
        );
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class);
    }

    public function blogPosts(): HasMany
    {
        return $this->hasMany(BlogPost::class);
    }
}
