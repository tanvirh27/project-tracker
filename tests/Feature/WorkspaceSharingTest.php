<?php

namespace Tests\Feature;

use App\Mail\InvitationMail;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class WorkspaceSharingTest extends TestCase
{
    use RefreshDatabase;

    private User $owner;
    private int $workspaceId;
    private array $site;
    private array $api;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();

        $this->owner = User::factory()->create(['name' => 'Owner', 'email' => 'owner@example.com']);
        $this->actingAs($this->owner);
        $this->site = $this->postJson('/api/projects', ['name' => 'Website', 'start_date' => '2026-12-01', 'goals' => [['title' => 'Launch', 'deadline' => '2026-12-20']]])->json('data');
        $this->api  = $this->postJson('/api/projects', ['name' => 'API', 'start_date' => '2026-12-01'])->json('data');
        $this->workspaceId = $this->getJson('/api/workspaces')->json('data.0.id');
    }

    /** Invites $email with the given access and returns the link token. */
    private function invite(string $email, string $role, array $projects): string
    {
        $this->actingAs($this->owner);
        $url = $this->postJson("/api/workspaces/{$this->workspaceId}/invitations", compact('email', 'role', 'projects'))
            ->assertCreated()->json('invite_url');

        return basename($url);
    }

    private function join(string $email, string $role, array $projects): User
    {
        $token = $this->invite($email, $role, $projects);
        $user  = User::factory()->create(['email' => $email]);
        $this->actingAs($user)->postJson("/api/invites/{$token}/accept")->assertOk();

        return $user;
    }

    private function signOut(): void
    {
        Auth::forgetGuards();
    }

    public function test_owner_gets_a_workspace_and_full_access(): void
    {
        $this->getJson('/api/workspaces')->assertJsonPath('data.0.role', 'owner')->assertJsonPath('data.0.name', "Owner's workspace");
        $this->getJson("/api/projects/{$this->site['id']}")
            ->assertJsonPath('data.access', 'owner')
            ->assertJsonPath('data.can', ['edit' => true, 'manage' => true, 'delete' => true]);
    }

    public function test_invite_emails_a_link_and_shows_as_pending(): void
    {
        $this->invite('nadia@example.com', 'member', [['id' => $this->site['id'], 'access' => 'edit']]);

        Mail::assertSent(InvitationMail::class, fn ($m) => $m->hasTo('nadia@example.com'));
        $this->getJson("/api/workspaces/{$this->workspaceId}/people")
            ->assertOk()
            ->assertJsonCount(1, 'data.members') // just the owner
            ->assertJsonPath('data.invitations.0.email', 'nadia@example.com')
            ->assertJsonPath('data.invitations.0.projects.0.access', 'edit');
    }

    public function test_invite_link_can_be_looked_up_without_signing_in(): void
    {
        $token = $this->invite('nadia@example.com', 'member', [['id' => $this->site['id'], 'access' => 'edit']]);
        $this->signOut();

        $this->getJson("/api/invites/{$token}")
            ->assertOk()
            ->assertJsonPath('data.workspace', "Owner's workspace")
            ->assertJsonPath('data.status', 'pending')
            ->assertJsonPath('data.has_account', false)
            ->assertJsonPath('data.projects', ['Website']);

        $this->getJson('/api/invites/not-a-real-token')->assertNotFound();
    }

    public function test_registering_from_an_invite_joins_the_workspace(): void
    {
        $token = $this->invite('nadia@example.com', 'member', [['id' => $this->site['id'], 'access' => 'edit']]);
        $this->signOut();

        $this->withHeader('Referer', 'http://localhost')->postJson('/api/register', [
            'name' => 'Nadia', 'email' => 'nadia@example.com', 'password' => 'secret123', 'password_confirmation' => 'secret123', 'invite_token' => $token,
        ])->assertCreated()->assertJsonPath('joined_workspace', "Owner's workspace");

        $this->getJson('/api/projects')->assertJsonCount(1, 'data')->assertJsonPath('data.0.name', 'Website')
            ->assertJsonPath('data.0.access', 'edit')->assertJsonPath('data.0.owner.name', 'Owner');
    }

    public function test_invite_only_works_for_its_own_email_and_only_once(): void
    {
        $token = $this->invite('nadia@example.com', 'member', [['id' => $this->site['id'], 'access' => 'edit']]);

        $stranger = User::factory()->create(['email' => 'someone@example.com']);
        $this->actingAs($stranger)->postJson("/api/invites/{$token}/accept")->assertForbidden();

        $nadia = User::factory()->create(['email' => 'Nadia@Example.com']);
        $this->actingAs($nadia)->postJson("/api/invites/{$token}/accept")->assertOk();
        $this->actingAs($nadia)->postJson("/api/invites/{$token}/accept")->assertStatus(410);
    }

    public function test_edit_access_can_work_on_goals_but_not_change_the_project(): void
    {
        $nadia = $this->join('nadia@example.com', 'member', [['id' => $this->site['id'], 'access' => 'edit']]);
        $goalId = $this->site['goals'][0]['id'];

        $this->actingAs($nadia);
        $task = $this->postJson("/api/goals/{$goalId}/tasks", ['title' => 'Copy', 'deadline' => '2026-12-15'])->assertCreated()->json('data');
        $this->putJson("/api/tasks/{$task['id']}", ['is_done' => true])->assertOk();
        $this->postJson("/api/projects/{$this->site['id']}/goals", ['title' => 'QA', 'start_date' => '2026-12-01', 'deadline' => '2026-12-18'])->assertCreated();

        $this->putJson("/api/projects/{$this->site['id']}", ['name' => 'Renamed'])->assertForbidden();
        $this->deleteJson("/api/projects/{$this->site['id']}")->assertForbidden();
        $this->getJson("/api/projects/{$this->api['id']}")->assertForbidden(); // no access
        $this->getJson("/api/projects/{$this->site['id']}")->assertJsonPath('data.can', ['edit' => true, 'manage' => false, 'delete' => false]);
    }

    public function test_view_access_is_read_only(): void
    {
        $sara = $this->join('sara@example.com', 'member', [['id' => $this->site['id'], 'access' => 'view']]);
        $goalId = $this->site['goals'][0]['id'];

        $this->actingAs($sara);
        $this->getJson("/api/goals/{$goalId}")->assertOk()->assertJsonPath('data.project.can.edit', false);
        $this->postJson("/api/goals/{$goalId}/tasks", ['title' => 'Nope', 'deadline' => '2026-12-15'])->assertForbidden();
        $this->postJson("/api/goals/{$goalId}/complete")->assertForbidden();
        $this->putJson("/api/goals/{$goalId}", ['title' => 'Nope'])->assertForbidden();
        $this->getJson('/api/dashboard')->assertOk()->assertJsonPath('data.closing_goals.0.can_edit', false);
    }

    public function test_viewer_role_is_capped_at_view(): void
    {
        $viewer = $this->join('v@example.com', 'viewer', [['id' => $this->site['id'], 'access' => 'edit']]);
        $this->actingAs($viewer)->getJson("/api/projects/{$this->site['id']}")->assertJsonPath('data.access', 'view');

        $memberId = $this->actingAs($this->owner)->getJson("/api/workspaces/{$this->workspaceId}/people")->json('data.members.1.id');
        $this->putJson("/api/workspace-members/{$memberId}/projects/{$this->api['id']}", ['access' => 'edit'])->assertStatus(422);
    }

    public function test_owner_can_change_access_role_and_remove_people(): void
    {
        $nadia = $this->join('nadia@example.com', 'member', [['id' => $this->site['id'], 'access' => 'edit']]);
        $memberId = $this->actingAs($this->owner)->getJson("/api/workspaces/{$this->workspaceId}/people")->json('data.members.1.id');

        $this->putJson("/api/workspace-members/{$memberId}/projects/{$this->api['id']}", ['access' => 'view'])->assertOk();
        $this->putJson("/api/workspace-members/{$memberId}/projects/{$this->site['id']}", ['access' => 'none'])->assertOk();
        $this->actingAs($nadia)->getJson('/api/projects')->assertJsonCount(1, 'data')->assertJsonPath('data.0.name', 'API');

        $this->actingAs($this->owner)->putJson("/api/workspace-members/{$memberId}", ['role' => 'admin'])->assertOk();
        $this->deleteJson("/api/workspace-members/{$memberId}")->assertOk();
        $nadia->forgetWorkspaceRoles();
        $this->actingAs($nadia)->getJson('/api/projects')->assertJsonCount(0, 'data');
    }

    public function test_admins_manage_people_but_not_other_admins_and_cannot_mint_admins(): void
    {
        $admin = $this->join('admin@example.com', 'admin', [['id' => $this->site['id'], 'access' => 'edit']]);
        $other = $this->join('admin2@example.com', 'admin', []);
        $member = $this->join('m@example.com', 'member', []);

        $people = $this->actingAs($admin)->getJson("/api/workspaces/{$this->workspaceId}/people")->assertOk();
        $ids = collect($people->json('data.members'))->pluck('id', 'user.email');

        $this->putJson("/api/workspace-members/{$ids['m@example.com']}/projects/{$this->site['id']}", ['access' => 'view'])->assertOk();
        $this->putJson("/api/workspace-members/{$ids['m@example.com']}", ['role' => 'admin'])->assertForbidden();
        $this->deleteJson("/api/workspace-members/{$ids['admin2@example.com']}")->assertForbidden();
        $this->postJson("/api/workspaces/{$this->workspaceId}/invitations", ['email' => 'x@example.com', 'role' => 'admin', 'projects' => []])->assertForbidden();

        // Admin with edit access may change the project's details, but not delete it.
        $this->putJson("/api/projects/{$this->site['id']}", ['name' => 'Website v2'])->assertOk();
        $this->deleteJson("/api/projects/{$this->site['id']}")->assertForbidden();
        unset($other, $member);
    }

    public function test_members_cannot_manage_people(): void
    {
        $nadia = $this->join('nadia@example.com', 'member', []);
        $this->actingAs($nadia)->getJson("/api/workspaces/{$this->workspaceId}/people")->assertForbidden();
        $this->postJson("/api/workspaces/{$this->workspaceId}/invitations", ['email' => 'x@example.com', 'role' => 'member', 'projects' => []])->assertForbidden();
    }

    public function test_cannot_invite_existing_members_or_to_other_peoples_projects(): void
    {
        $this->join('nadia@example.com', 'member', []);
        $this->actingAs($this->owner)->postJson("/api/workspaces/{$this->workspaceId}/invitations", ['email' => 'nadia@example.com', 'role' => 'member', 'projects' => []])
            ->assertUnprocessable()->assertJsonValidationErrors('email');

        $outsider = User::factory()->create();
        $theirs = $this->actingAs($outsider)->postJson('/api/projects', ['name' => 'Theirs', 'start_date' => '2026-12-01'])->json('data');
        $this->actingAs($this->owner)->postJson("/api/workspaces/{$this->workspaceId}/invitations", ['email' => 'y@example.com', 'role' => 'member', 'projects' => [['id' => $theirs['id'], 'access' => 'edit']]])
            ->assertUnprocessable()->assertJsonValidationErrors('projects.0.id');
    }

    public function test_resend_replaces_the_link_and_cancel_removes_the_invite(): void
    {
        $old = $this->invite('nadia@example.com', 'member', []);
        $inviteId = $this->getJson("/api/workspaces/{$this->workspaceId}/people")->json('data.invitations.0.id');

        $new = basename($this->postJson("/api/invitations/{$inviteId}/resend")->assertOk()->json('invite_url'));
        $this->assertNotSame($old, $new);
        $this->getJson("/api/invites/{$old}")->assertNotFound();

        $this->putJson("/api/invitations/{$inviteId}", ['role' => 'viewer', 'projects' => [['id' => $this->site['id'], 'access' => 'edit']]])
            ->assertOk()->assertJsonPath('data.role', 'viewer')->assertJsonPath('data.projects.0.access', 'view');

        $this->deleteJson("/api/invitations/{$inviteId}")->assertOk();
        $this->getJson("/api/invites/{$new}")->assertNotFound();
    }

    public function test_member_can_leave_a_workspace(): void
    {
        $nadia = $this->join('nadia@example.com', 'member', [['id' => $this->site['id'], 'access' => 'edit']]);
        $this->actingAs($nadia)->deleteJson("/api/workspaces/{$this->workspaceId}/leave")->assertOk();
        $nadia->forgetWorkspaceRoles();
        $this->getJson('/api/projects')->assertJsonCount(0, 'data');
    }

    public function test_profile_and_password_can_be_changed(): void
    {
        $this->putJson('/api/user/profile', ['name' => 'New Name', 'email' => 'new@example.com'])->assertOk()->assertJsonPath('name', 'New Name');
        $other = User::factory()->create(['email' => 'taken@example.com']);
        $this->putJson('/api/user/profile', ['name' => 'X', 'email' => $other->email])->assertJsonValidationErrors('email');

        $this->putJson('/api/user/password', ['current_password' => 'wrong', 'password' => 'newpass123', 'password_confirmation' => 'newpass123'])
            ->assertJsonValidationErrors('current_password');
        $this->putJson('/api/user/password', ['current_password' => 'password', 'password' => 'newpass123', 'password_confirmation' => 'newpass123'])->assertOk();
    }
}
