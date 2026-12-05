<script lang="ts">
  import { m } from "$lib/paraglide/messages";
  import Rich from "$lib/components/Rich.svelte";
  import { slot } from "$lib/rich";
  import type { Component } from "svelte";
  import { ModeWatcher } from "mode-watcher";

  import AppShell from "$lib/components/AppShell.svelte";
  import { Alert, AlertDescription, AlertTitle } from "$lib/components/ui/alert";
  import { Button } from "$lib/components/ui/button";
  import { Toaster } from "$lib/components/ui/sonner";
  import { location, matchRoute } from "$lib/router.svelte";
  import { goto, ROUTES, routeEntries, type RouteName } from "$lib/routes";
  import { session } from "$lib/session.svelte";
  import Challenge from "./routes/Challenge.svelte";
  import Dashboard from "./routes/Dashboard.svelte";
  import History from "./routes/History.svelte";
  import Join from "./routes/Join.svelte";
  import Landing from "./routes/Landing.svelte";
  import Leaderboard from "./routes/Leaderboard.svelte";
  import Login from "./routes/Login.svelte";
  import ManageResults from "./routes/ManageResults.svelte";
  import ManageSpace from "./routes/ManageSpace.svelte";
  import Register from "./routes/Register.svelte";
  import Space from "./routes/Space.svelte";

  /**
   * The page for each route in `$lib/routes`. Declaring it as a complete `Record<RouteName, …>`
   * means a route added to the config without a page here is a type error.
   */
  const pages: Record<RouteName, Component<any>> = {
    home: Landing,
    login: Login,
    register: Register,
    dashboard: Dashboard,
    manageSpace: ManageSpace,
    manageResults: ManageResults,
    join: Join,
    space: Space,
    challenge: Challenge,
    leaderboard: Leaderboard,
    myResults: History,
  };

  const matched = $derived.by(() => {
    for (const [name, route] of routeEntries) {
      const params = matchRoute(route.path, location.path);
      if (params) return { name, route, params };
    }
    return null;
  });

  /** The session kind the current page needs and does not have, if any. */
  const missing = $derived(
    matched?.route.requires && matched.route.requires !== session.current?.kind ? matched.route.requires : null
  );
</script>

<ModeWatcher />
<Toaster />

{#snippet path()}<code>{location.path}</code>{/snippet}

<AppShell>
  {#if matched === null}
    <Alert>
      <AlertTitle>{m.page_not_found()}</AlertTitle>
      <AlertDescription>
        <Rich text={m.page_nothing_lives_at({ path: slot(0) })} parts={[path]} />
        <Button variant="link" class="h-auto p-0" onclick={() => goto(ROUTES.home)}>{m.page_go_to_start()}</Button>
      </AlertDescription>
    </Alert>
  {:else if missing === "organizer"}
    <Alert>
      <AlertTitle>{m.page_log_in_first()}</AlertTitle>
      <AlertDescription>
        {m.page_organisers_only()}
        <Button variant="link" class="h-auto p-0" onclick={() => goto(ROUTES.login)}>{m.nav_log_in()}</Button>
      </AlertDescription>
    </Alert>
  {:else if missing === "participant"}
    <Alert>
      <AlertTitle>{m.page_join_first()}</AlertTitle>
      <AlertDescription>
        {m.page_participants_only()}
        <Button variant="link" class="h-auto p-0" onclick={() => goto(ROUTES.home)}>{m.page_enter_join_code()}</Button>
      </AlertDescription>
    </Alert>
  {:else}
    {@const Page = pages[matched.name]}
    <!-- Keyed so switching between two matches of the same route remounts with fresh state. -->
    {#key location.path}
      <Page {...matched.params} />
    {/key}
  {/if}
</AppShell>
