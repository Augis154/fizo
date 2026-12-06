<script lang="ts">
  import { m } from "$lib/paraglide/messages";
  import { describeError } from "$lib/errors";
  import { formatDate } from "$lib/format";
  import ChevronRightIcon from "@lucide/svelte/icons/chevron-right";
  import PlusIcon from "@lucide/svelte/icons/plus";

  import { api, unwrap } from "$lib/api";
  import Link from "$lib/components/Link.svelte";
  import CreateSpaceDialog from "$lib/components/CreateSpaceDialog.svelte";
  import { Alert, AlertDescription, AlertTitle } from "$lib/components/ui/alert";
  import { Badge } from "$lib/components/ui/badge";
  import { Button } from "$lib/components/ui/button";
  import { Card, CardAction, CardDescription, CardHeader, CardTitle } from "$lib/components/ui/card";
  import { Skeleton } from "$lib/components/ui/skeleton";
  import { ROUTES } from "$lib/routes";

  // Fetched rather than read from the session, so the page shows what the server holds now.
  const account = $derived((async () => unwrap(await api.users.me.$get()))());

  // Bumped after a create to re-run the loader.
  let reloadToken = $state(0);
  const reload = () => (reloadToken += 1);

  // Loaded apart from the account, so one failing does not hide the other. Newest first, as the API
  // does not order them.
  const spaces = $derived.by(() => {
    reloadToken;
    return (async () => {
      const found = await unwrap(await api.users.me.spaces.$get());
      return found.toSorted((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    })();
  });

  let createOpen = $state(false);
</script>

{#await account}
  <Skeleton class="h-14 w-64" />
{:then user}
  <div class="space-y-1">
    <h1 class="flex flex-wrap items-center gap-2 text-2xl font-semibold tracking-tight">
      {user.name}
      <Badge variant="secondary">
        {user.role === "admin" ? m.dashboard_role_admin() : m.dashboard_role_organiser()}
      </Badge>
    </h1>
    <p class="text-muted-foreground text-sm break-all">{user.email}</p>
  </div>
{:catch error}
  <Alert variant="destructive">
    <AlertTitle>{m.load_account()}</AlertTitle>
    <AlertDescription>{describeError(error)}</AlertDescription>
  </Alert>
{/await}

<section class="space-y-3">
  <div class="flex items-center justify-between gap-2">
    <h2 class="text-lg font-medium">
      {m.dashboard_your_spaces()}
      {#await spaces then items}
        {#if items.length > 0}
          <Badge variant="secondary">{items.length}</Badge>
        {/if}
      {:catch}
        <!-- The failure is reported below. -->
      {/await}
    </h2>
    <Button size="sm" onclick={() => (createOpen = true)}>
      <PlusIcon />
      {m.dashboard_new_space()}
    </Button>
  </div>

  {#await spaces}
    <Skeleton class="h-24 w-full" />
  {:then items}
    {#each items as space (space.id)}
      <Link to={ROUTES.manageSpace} params={{ id: space.id }} class="group block rounded-4xl">
        <Card class="group-hover:bg-muted/50 transition-colors">
          <CardHeader>
            <CardTitle>{space.title}</CardTitle>
            <CardDescription>{m.dashboard_created_on({ date: formatDate(space.createdAt) })}</CardDescription>
            <CardAction class="self-center">
              <ChevronRightIcon class="text-muted-foreground size-4 transition-transform group-hover:translate-x-1" />
            </CardAction>
          </CardHeader>
        </Card>
      </Link>
    {:else}
      <p class="text-muted-foreground text-sm">{m.dashboard_no_spaces()}</p>
    {/each}
  {:catch error}
    <Alert variant="destructive">
      <AlertTitle>{m.load_spaces()}</AlertTitle>
      <AlertDescription>{describeError(error)}</AlertDescription>
    </Alert>
  {/await}
</section>

<CreateSpaceDialog bind:open={createOpen} oncreated={reload} />
