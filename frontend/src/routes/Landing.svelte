<script lang="ts">
  import { m } from "$lib/paraglide/messages";
  import Rich from "$lib/components/display/Rich.svelte";
  import { slot } from "$lib/rich";
  import Link from "$lib/components/layout/Link.svelte";
  import { Button, buttonVariants } from "$lib/components/ui/button";
  import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "$lib/components/ui/card";
  import { Input } from "$lib/components/ui/input";
  import { Label } from "$lib/components/ui/label";
  import { goto, ROUTES } from "$lib/routes";
  import { session } from "$lib/session.svelte";

  const participant = $derived(session.participant);
  const user = $derived(session.user);

  let code = $state("");

  const open = (event: SubmitEvent) => {
    event.preventDefault();
    const shortId = code.trim();
    if (shortId) goto(ROUTES.join, { shortId });
  };
</script>

<Card>
  <CardHeader>
    <CardTitle>{m.landing_title()}</CardTitle>
    <CardDescription>
      {m.landing_intro()}
    </CardDescription>
  </CardHeader>

  <CardContent class="space-y-6">
    {#if user}
      <div class="space-y-3">
        {#snippet who()}<span class="font-medium">{user.name}</span>{/snippet}
        <p class="text-sm"><Rich text={m.landing_logged_in({ name: slot(0) })} parts={[who]} /></p>
        <Link to={ROUTES.dashboard} class={buttonVariants({ size: "sm" })}>{m.landing_go_dashboard()}</Link>
      </div>
    {:else if participant}
      <div class="space-y-3">
        {#snippet who()}<span class="font-medium">{participant.name}</span>{/snippet}
        <p class="text-sm"><Rich text={m.landing_taking_part({ name: slot(0) })} parts={[who]} /></p>
        <Link to={ROUTES.space} class={buttonVariants({ size: "sm" })}>{m.landing_go_challenges()}</Link>
      </div>
    {:else}
      <p class="text-muted-foreground text-sm">
        {m.landing_hint()}
      </p>

      <form class="flex items-end gap-2" onsubmit={open}>
        <div class="flex-1 space-y-1.5">
          <Label for="join-code">{m.landing_join_code()}</Label>
          <Input id="join-code" class="h-11 text-base" bind:value={code} autocomplete="off" />
        </div>
        <Button type="submit" size="lg" class="h-11" disabled={code.trim() === ""}>{m.landing_open_code()}</Button>
      </form>

      {#snippet login()}<Link to={ROUTES.login} class="underline underline-offset-4">{m.nav_log_in()}</Link>{/snippet}
      {#snippet register()}<Link to={ROUTES.register} class="underline underline-offset-4">
          {m.landing_create_account()}
        </Link>{/snippet}
      <p class="text-muted-foreground text-sm">
        <Rich text={m.landing_organising({ login: slot(0), register: slot(1) })} parts={[login, register]} />
      </p>
    {/if}
  </CardContent>
</Card>
