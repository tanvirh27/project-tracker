<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\CategoryController;
use App\Http\Controllers\AchievementsController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\GoalController;
use App\Http\Controllers\ProjectController;
use App\Http\Controllers\TaskController;
use App\Http\Controllers\Settings\InvitationController;
use App\Http\Controllers\Settings\PeopleController;
use App\Http\Controllers\Settings\ProfileController;
use App\Http\Controllers\Settings\WorkspaceController;
use Illuminate\Support\Facades\Route;

Route::post('/register', [AuthController::class, 'register']);
Route::post('/login',    [AuthController::class, 'login']);

// Invite links: anyone with the link can see what it's for.
Route::get('invites/{token}', [InvitationController::class, 'show'])->middleware('throttle:30,1');

Route::middleware('auth:sanctum')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/user',    [AuthController::class, 'user']);

    Route::get('dashboard', DashboardController::class);
    Route::get('achievements', AchievementsController::class);

    Route::apiResource('projects', ProjectController::class);

    // Goals: nested for index+store, shallow for show+update+destroy
    Route::apiResource('projects.goals', GoalController::class)
        ->shallow()
        ->except(['index']);
    Route::get('projects/{project}/goals', [GoalController::class, 'index']);
    Route::post('goals/{goal}/complete', [GoalController::class, 'complete']);

    // Tasks: nested for index+store, standalone for update+destroy
    Route::get('goals/{goal}/tasks',    [TaskController::class, 'index']);
    Route::post('goals/{goal}/tasks',   [TaskController::class, 'store']);
    Route::put('tasks/{task}',          [TaskController::class, 'update']);
    Route::delete('tasks/{task}',       [TaskController::class, 'destroy']);

    // Settings: profile
    Route::put('user/profile',  [ProfileController::class, 'update']);
    Route::put('user/password', [ProfileController::class, 'password'])->middleware('throttle:6,1');

    // Settings: workspace, people & access
    Route::get('workspaces',                       [WorkspaceController::class, 'index']);
    Route::put('workspaces/{workspace}',           [WorkspaceController::class, 'update']);
    Route::delete('workspaces/{workspace}/leave',  [WorkspaceController::class, 'leave']);
    Route::get('workspaces/{workspace}/people',    [PeopleController::class, 'index']);
    Route::put('workspace-members/{member}',       [PeopleController::class, 'updateRole']);
    Route::put('workspace-members/{member}/projects/{project}', [PeopleController::class, 'updateAccess'])->whereNumber('project');
    Route::delete('workspace-members/{member}',    [PeopleController::class, 'destroy']);
    Route::post('workspaces/{workspace}/invitations', [InvitationController::class, 'store'])->middleware('throttle:20,1');
    Route::put('invitations/{invitation}',         [InvitationController::class, 'update']);
    Route::post('invitations/{invitation}/resend', [InvitationController::class, 'resend'])->middleware('throttle:10,1');
    Route::delete('invitations/{invitation}',      [InvitationController::class, 'destroy']);
    Route::post('invites/{token}/accept',          [InvitationController::class, 'accept'])->middleware('throttle:10,1');

    // Categories
    Route::get('categories',  [CategoryController::class, 'index']);
    Route::post('categories', [CategoryController::class, 'store']);
});
