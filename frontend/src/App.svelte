<script lang="ts">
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

<AppShell>
  {#if matched === null}
    <Alert>
      <AlertTitle>Page not found</AlertTitle>
      <AlertDescription>
        Nothing lives at <code>{location.path}</code>.
        <Button variant="link" class="h-auto p-0" onclick={() => goto(ROUTES.home)}>Go to the start</Button>
      </AlertDescription>
    </Alert>
  {:else if missing === "organizer"}
    <Alert>
      <AlertTitle>Log in first</AlertTitle>
      <AlertDescription>
        This page is for organisers.
        <Button variant="link" class="h-auto p-0" onclick={() => goto(ROUTES.login)}>Log in</Button>
      </AlertDescription>
    </Alert>
  {:else if missing === "participant"}
    <Alert>
      <AlertTitle>Join a space first</AlertTitle>
      <AlertDescription>
        This page is for participants of a sports space. Open the join link your organiser gave you.
        <Button variant="link" class="h-auto p-0" onclick={() => goto(ROUTES.home)}>Enter a join code</Button>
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
