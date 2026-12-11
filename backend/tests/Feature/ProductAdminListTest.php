<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ProductAdminListTest extends TestCase
{
    use RefreshDatabase;

    private function headers(): array
    {
        $u = User::create(['name' => 'Admin', 'email' => 'a@vitorra.org', 'password' => 'changeme123changeme', 'role' => 'admin']);

        return ['Authorization' => 'Bearer '.$u->createToken('t', ['admin'])->plainTextToken];
    }

    public function test_every_product_is_reachable_searchable_and_counted(): void
    {
        foreach (range(1, 45) as $i) {
            Product::create(['name' => "Varta Blue Dynamic B{$i}", 'slug' => "varta-b{$i}", 'category' => 'VARTA', 'is_published' => true]);
        }
        Product::create(['name' => 'FET-PRO-FI', 'slug' => 'fet-pro-fi', 'category' => 'FET', 'is_published' => true]);
        $h = $this->headers();

        $this->withHeaders($h)->getJson('/api/admin/products?category=VARTA&per_page=200')->assertOk()
            ->assertJsonPath('total', 45)->assertJsonCount(45, 'data')
            ->assertJsonPath('counts.VARTA', 45)->assertJsonPath('counts.FET', 1);
        $this->withHeaders($h)->getJson('/api/admin/products?q=B17')->assertOk()
            ->assertJsonPath('total', 1)->assertJsonPath('data.0.slug', 'varta-b17');
        $this->withHeaders($h)->getJson('/api/admin/products?per_page=999')->assertUnprocessable();
    }
}
