<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('projects', function (Blueprint $table) {
            $table->enum('status', ['active', 'on_hold', 'completed', 'archived'])->default('active')->change();
        });
    }

    public function down(): void
    {
        DB::table('projects')->where('status', 'on_hold')->update(['status' => 'active']);

        Schema::table('projects', function (Blueprint $table) {
            $table->enum('status', ['active', 'completed', 'archived'])->default('active')->change();
        });
    }
};
