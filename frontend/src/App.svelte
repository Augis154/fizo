<script lang="ts">
  import { m } from "$lib/paraglide/messages";
  import Rich from "$lib/components/display/Rich.svelte";
  import { slot } from "$lib/rich";
  import type { Component } from "svelte";
  import { ModeWatcher } from "mode-watcher";

  import AppShell from "$lib/components/layout/AppShell.svelte";
  import { Alert, AlertDescription, AlertTitle } from "$lib/components/ui/alert";
  import { Button } from "$lib/components/ui/button";
  import { Skeleton } from "$lib/components/ui/skeleton";
  import { location, matchRoute } from "$lib/router.svelte";
  import { goto, ROUTES, routeEntries, type RouteName } from "$lib/routes";
  import { session } from "$lib/session.svelte";

  /**
   * The page for each route in `$lib/routes`, fetched when first visited so that opening the app
   * downloads only the page asked for. Declaring it as a complete `Record<RouteName, …>` means a
   * route added to the config without a page here is a type error.
   */
  const pages: Record<RouteName, () => Promise<{ default: Component<any> }>> = {
    home: () => import("./routes/Landing.svelte"),
    login: () => import("./routes/Login.svelte"),
    register: () => import("./routes/Register.svelte"),
    dashboard: () => import("./routes/Dashboard.svelte"),
    manageSpace: () => import("./routes/ManageSpace.svelte"),
    manageResults: () => import("./routes/ManageResults.svelte"),
    join: () => import("./routes/Join.svelte"),
    joinChallenge: () => import("./routes/Join.svelte"),
    space: () => import("./routes/Space.svelte"),
    challenge: () => import("./routes/Challenge.svelte"),
    submitResult: () => import("./routes/SubmitResult.svelte"),
    challengeResults: () => import("./routes/ChallengeResults.svelte"),
    myDetails: () => import("./routes/Details.svelte"),
    myResults: () => import("./routes/History.svelte"),
  };

  // A page already fetched is handed back as it is, so returning to it shows no loading state.
  const loaded: Partial<Record<RouteName, Component<any>>> = {};
  const load = (name: RouteName) => loaded[name] ?? pages[name]().then((module) => (loaded[name] = module.default));

  // Nothing raises a toast before the user acts, so its container need not hold up the first paint.
  const toaster = import("$lib/components/ui/sonner");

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
{#await toaster then { Toaster }}
  <Toaster />
{/await}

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
    <!-- Keyed so switching between two matches of the same route remounts with fresh state. -->
    {#key location.path}
      {#await load(matched.name)}
        <Skeleton class="h-10 w-64" />
        <Skeleton class="h-40 w-full" />
      {:then Page}
        <Page {...matched.params} />
      {:catch}
        <!-- Offline, or a new version was deployed and this one's files are gone. Reloading fixes both. -->
        <Alert variant="destructive">
          <AlertTitle>{m.load_page()}</AlertTitle>
          <AlertDescription>
            {m.page_check_connection()}
            <Button variant="link" class="h-auto p-0" onclick={() => window.location.reload()}>
              {m.page_reload()}
            </Button>
          </AlertDescription>
        </Alert>
      {/await}
    {/key}
  {/if}
</AppShell>
