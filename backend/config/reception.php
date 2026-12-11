<?php

/*
 * The front desk (reception tablet). Who is alerted lives in Settings → Front
 * desk (settings: reception_first, reception_backup, reception_operations);
 * the reasons a visitor can come for, and the booking times, live here.
 *
 * team: sales      → the first-line people, then the backup after the wait
 *       operations → the Operations people (job interviews, suppliers)
 *       person     → the receptionist picks who they are meeting
 * product: the enquiry product a walk-in becomes (null = none)
 */
return [
    'timezone' => 'Africa/Kampala',

    'reasons' => [
        'FET' => ['label' => 'Fuel Eco Tech', 'team' => 'sales', 'product' => 'FET'],
        'VARTA' => ['label' => 'Varta battery', 'team' => 'sales', 'product' => 'VARTA'],
        'SEAL' => ['label' => 'SEAL wound spray', 'team' => 'sales', 'product' => 'SEAL'],
        'COFFEE' => ['label' => 'Coffee export', 'team' => 'sales', 'product' => 'COFFEE'],
        'LOGISTICS' => ['label' => 'Logistics', 'team' => 'sales', 'product' => 'LOGISTICS'],
        'COLLECT' => ['label' => 'Collect an order', 'team' => 'sales', 'product' => null],
        'MEETING' => ['label' => 'Meeting', 'team' => 'person', 'product' => null],
        'INTERVIEW' => ['label' => 'Job interview', 'team' => 'operations', 'product' => null],
        'SUPPLIER' => ['label' => 'Supplier or delivery', 'team' => 'operations', 'product' => null],
        'OTHER' => ['label' => 'Something else', 'team' => 'sales', 'product' => null],
    ],

    // Minutes without an answer before the backup is alerted (Settings can change it).
    'escalate_after' => 3,
    // Minutes after which the tablet shows the visitor in red: walk over.
    'overdue_after' => 6,

    // Bookings: half-hour visits on these days and hours (Kampala time).
    'booking' => [
        'days' => [1, 2, 3, 4, 5, 6],
        'open' => '09:00',
        'close' => '17:00',
        'saturday_close' => '13:00',
        'minutes' => 30,
    ],
];
