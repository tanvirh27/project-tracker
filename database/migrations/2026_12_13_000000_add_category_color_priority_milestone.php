<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('projects', function (Blueprint $table) {
            $table->string('category', 40)->nullable()->after('description');
            $table->string('color', 7)->default('#d1a985')->after('category');
        });

        Schema::table('goals', function (Blueprint $table) {
            $table->enum('priority', ['low', 'medium', 'high'])->default('medium')->after('deadline');
            $table->boolean('is_milestone')->default(false)->after('priority');
        });
    }

    public function down(): void
    {
        Schema::table('goals', function (Blueprint $table) {
            $table->dropColumn(['priority', 'is_milestone']);
        });

        Schema::table('projects', function (Blueprint $table) {
            $table->dropColumn(['category', 'color']);
        });
    }
};
