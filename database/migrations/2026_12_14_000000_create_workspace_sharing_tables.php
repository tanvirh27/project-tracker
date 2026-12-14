<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // One workspace per owner; it holds every project that user owns.
        Schema::create('workspaces', function (Blueprint $table) {
            $table->id();
            $table->foreignId('owner_id')->unique()->constrained('users')->cascadeOnDelete();
            $table->string('name', 80);
            $table->timestamps();
        });

        // People the owner has let into the workspace (the owner is not listed here).
        Schema::create('workspace_members', function (Blueprint $table) {
            $table->id();
            $table->foreignId('workspace_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->enum('role', ['admin', 'member', 'viewer'])->default('member');
            $table->timestamps();
            $table->unique(['workspace_id', 'user_id']);
        });

        // Per-project access for workspace members. No row = no access.
        Schema::create('project_members', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->enum('access', ['edit', 'view'])->default('edit');
            $table->timestamps();
            $table->unique(['project_id', 'user_id']);
        });

        Schema::create('invitations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('workspace_id')->constrained()->cascadeOnDelete();
            $table->foreignId('invited_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('email');
            $table->enum('role', ['admin', 'member', 'viewer'])->default('member');
            $table->string('token_hash', 64)->unique(); // sha256 of the link token; the token itself is never stored
            $table->timestamp('expires_at');
            $table->timestamp('accepted_at')->nullable();
            $table->timestamps();
            $table->index(['workspace_id', 'email']);
        });

        Schema::create('invitation_projects', function (Blueprint $table) {
            $table->id();
            $table->foreignId('invitation_id')->constrained()->cascadeOnDelete();
            $table->foreignId('project_id')->constrained()->cascadeOnDelete();
            $table->enum('access', ['edit', 'view'])->default('edit');
            $table->unique(['invitation_id', 'project_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('invitation_projects');
        Schema::dropIfExists('invitations');
        Schema::dropIfExists('project_members');
        Schema::dropIfExists('workspace_members');
        Schema::dropIfExists('workspaces');
    }
};
