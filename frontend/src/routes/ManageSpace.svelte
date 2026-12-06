<script lang="ts">
  import { m } from "$lib/paraglide/messages";
  import { describeError } from "$lib/errors";
  import { formatDate } from "$lib/format";
  import ChevronRightIcon from "@lucide/svelte/icons/chevron-right";
  import ShareIcon from "@lucide/svelte/icons/share-2";
  import PencilIcon from "@lucide/svelte/icons/pencil";
  import PlusIcon from "@lucide/svelte/icons/plus";

  import { api, unwrap } from "$lib/api";
  import { challengeStatus, formatChallengePeriod, STATUS_BADGES } from "$lib/challenge-status";
  import BackLink from "$lib/components/layout/BackLink.svelte";
  import ShareDialog from "$lib/components/dialogs/ShareDialog.svelte";
  import ChallengeDialog from "$lib/components/dialogs/ChallengeDialog.svelte";
  import DeleteSpaceDialog from "$lib/components/dialogs/DeleteSpaceDialog.svelte";
  import { GENDER_LABELS } from "$lib/components/forms/GenderSelect.svelte";
  import Link from "$lib/components/layout/Link.svelte";
  import SpaceDialog from "$lib/components/dialogs/SpaceDialog.svelte";
  import { Alert, AlertDescription, AlertTitle } from "$lib/components/ui/alert";
  import { Badge } from "$lib/components/ui/badge";
  import { Button } from "$lib/components/ui/button";
  import { Card, CardAction, CardDescription, CardHeader, CardTitle } from "$lib/components/ui/card";
  import { Skeleton } from "$lib/components/ui/skeleton";
  import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "$lib/components/ui/table";
  import { goto, href, ROUTES } from "$lib/routes";

  let { id }: { id: string } = $props();

  const space = $derived((async () => unwrap(await api.spaces[":id"].$get({ param: { id } })))());

  // The new title after a rename, so the page need not reload to show it.
  let renamed = $state<string | null>(null);

  // Bumped after a challenge is created to re-run the loader.
  let reloadToken = $state(0);
  let createOpen = $state(false);

  const challenges = $derived.by(() => {
    reloadToken;
    return (async () => {
      const found = await unwrap(await api.spaces[":id"].challenges.$get({ param: { id } }));
      return found.toSorted((a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime());
    })();
  });

  // Loaded apart from the space, so one failing does not hide the other.
  const participants = $derived(
    (async () => {
      const found = await unwrap(await api.spaces[":id"].participants.$get({ param: { id } }));
      return found.toSorted((a, b) => a.name.localeCompare(b.name, "lt"));
    })()
  );

  // The space the delete dialog is about, set when it opens.
  let selected = $state<{ id: string; title: string } | null>(null);
  let deleteOpen = $state(false);
  let shareOpen = $state(false);
  let editOpen = $state(false);

  /** The full address, since this is what the organiser sends to participants. */
  const joinLink = (shortId: string) => `${window.location.origin}${href(ROUTES.join, { shortId })}`;
</script>

<BackLink to={ROUTES.dashboard}>{m.space_all()}</BackLink>

{#await space}
  <Skeleton class="h-10 w-64" />
  <Skeleton class="h-32 w-full" />
{:then found}
  <div class="flex flex-col items-start gap-3 sm:flex-row sm:justify-between">
    <div class="min-w-0 space-y-1">
      <h1 class="text-2xl font-semibold tracking-tight break-words">{renamed ?? found.title}</h1>
      <p class="text-muted-foreground text-sm">{m.dashboard_created_on({ date: formatDate(found.createdAt) })}</p>
    </div>
    <div class="flex flex-wrap gap-2 sm:shrink-0">
      <Button variant="outline" size="sm" onclick={() => (shareOpen = true)}>
        <ShareIcon />
        {m.common_share()}
      </Button>
      <Button variant="outline" size="sm" onclick={() => (editOpen = true)}>
        <PencilIcon />
        {m.common_edit()}
      </Button>
    </div>
  </div>

  <section class="space-y-3">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="text-lg font-medium">
        {m.space_challenges()}
        {#await challenges then items}
          {#if items.length > 0}
            <Badge variant="secondary">{items.length}</Badge>
          {/if}
        {:catch}
          <!-- The failure is reported below. -->
        {/await}
      </h2>
      <Button size="sm" onclick={() => (createOpen = true)}>
        <PlusIcon />
        {m.challenge_new()}
      </Button>
    </div>

    {#await challenges}
      <Skeleton class="h-24 w-full" />
    {:then items}
      {#each items as challenge (challenge.id)}
        <Link to={ROUTES.manageResults} params={{ id, challengeId: challenge.id }} class="group block rounded-4xl">
          <Card class="group-hover:bg-muted/50 transition-colors">
            <CardHeader>
              <CardTitle class="flex flex-wrap items-center gap-2">
                {challenge.title}
                <Badge variant="secondary">{STATUS_BADGES[challengeStatus(challenge)]}</Badge>
              </CardTitle>
              <CardDescription>
                {formatChallengePeriod(challenge)}
              </CardDescription>
              <CardAction class="self-center">
                <ChevronRightIcon class="text-muted-foreground size-4 transition-transform group-hover:translate-x-1" />
              </CardAction>
            </CardHeader>
          </Card>
        </Link>
      {:else}
        <p class="text-muted-foreground text-sm">{m.space_no_challenges()}</p>
      {/each}
    {:catch error}
      <Alert variant="destructive">
        <AlertTitle>{m.load_challenges()}</AlertTitle>
        <AlertDescription>{describeError(error)}</AlertDescription>
      </Alert>
    {/await}
  </section>

  <section class="space-y-3">
    <h2 class="text-lg font-medium">
      {m.space_participants()}
      {#await participants then items}
        {#if items.length > 0}
          <Badge variant="secondary">{items.length}</Badge>
        {/if}
      {:catch}
        <!-- The failure is reported below. -->
      {/await}
    </h2>

    {#await participants}
      <Skeleton class="h-40 w-full" />
    {:then items}
      {#if items.length === 0}
        <p class="text-muted-foreground text-sm">{m.space_no_participants()}</p>
      {:else}
        <Card class="py-0">
          <div class="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{m.common_name()}</TableHead>
                  <TableHead class="text-right">{m.common_age()}</TableHead>
                  <TableHead>{m.gender_label()}</TableHead>
                  <TableHead class="max-sm:hidden">{m.space_column_joined()}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {#each items as participant (participant.id)}
                  <TableRow>
                    <TableCell class="font-medium whitespace-normal">{participant.name}</TableCell>
                    <TableCell class="text-right tabular-nums">{participant.age ?? "—"}</TableCell>
                    <TableCell>{participant.gender ? GENDER_LABELS[participant.gender] : "—"}</TableCell>
                    <TableCell class="max-sm:hidden">{formatDate(participant.createdAt)}</TableCell>
                  </TableRow>
                {/each}
              </TableBody>
            </Table>
          </div>
        </Card>
      {/if}
    {:catch error}
      <Alert variant="destructive">
        <AlertTitle>{m.load_participants()}</AlertTitle>
        <AlertDescription>{describeError(error)}</AlertDescription>
      </Alert>
    {/await}
  </section>

  <SpaceDialog
    bind:open={editOpen}
    space={{ id, title: renamed ?? found.title }}
    onsaved={(value) => (renamed = value)}
    ondelete={() => ((selected = { id, title: renamed ?? found.title }), (deleteOpen = true))}
  />

  <ShareDialog bind:open={shareOpen} title={m.space_join_link()} link={joinLink(found.shortId)} />
{:catch error}
  <Alert variant="destructive">
    <AlertTitle>{m.load_space()}</AlertTitle>
    <AlertDescription>{describeError(error)}</AlertDescription>
  </Alert>
{/await}

<ChallengeDialog bind:open={createOpen} spaceId={id} onsaved={() => (reloadToken += 1)} />

<DeleteSpaceDialog bind:open={deleteOpen} space={selected} ondeleted={() => goto(ROUTES.dashboard)} />
