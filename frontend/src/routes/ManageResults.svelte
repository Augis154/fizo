<script lang="ts">
  import { m } from "$lib/paraglide/messages";
  import { describeError } from "$lib/errors";
  import { formatDateTime } from "$lib/format";
  import PencilIcon from "@lucide/svelte/icons/pencil";
  import Trash2Icon from "@lucide/svelte/icons/trash-2";
  import { parseTemplateConfig, type ParticipantGender, type RawMetrics } from "shared";

  import { api, unwrap } from "$lib/api";
  import BackLink from "$lib/components/BackLink.svelte";
  import DeleteResultDialog from "$lib/components/DeleteResultDialog.svelte";
  import EditResultDialog from "$lib/components/EditResultDialog.svelte";
  import ScoreBreakdown from "$lib/components/ScoreBreakdown.svelte";
  import { Alert, AlertDescription, AlertTitle } from "$lib/components/ui/alert";
  import { Badge } from "$lib/components/ui/badge";
  import { Button } from "$lib/components/ui/button";
  import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "$lib/components/ui/card";
  import { Skeleton } from "$lib/components/ui/skeleton";
  import { ROUTES } from "$lib/routes";

  let { id, challengeId }: { id: string; challengeId: string } = $props();

  const PAGE_SIZE = 20;

  let offset = $state(0);
  // Bumped after an edit or delete to re-run the loader.
  let reloadToken = $state(0);

  const header = $derived(
    (async () => {
      const [challenge, template] = await Promise.all([
        api.challenges[":id"].$get({ param: { id: challengeId } }).then(unwrap),
        api.challenges[":id"].template.$get({ param: { id: challengeId } }).then(unwrap),
      ]);
      return { challenge, config: parseTemplateConfig(template.config) };
    })()
  );

  // Every attempt rather than each participant's best, since any one of them may be the wrong one.
  const results = $derived.by(() => {
    reloadToken;
    const query = { sort: "createdAt", order: "desc", limit: String(PAGE_SIZE), offset: String(offset) } as const;
    return api.challenges[":id"].results.$get({ param: { id: challengeId }, query }).then(unwrap);
  });

  let selected = $state<{ id: string; participantName: string; createdAt: string } | null>(null);
  let deleteOpen = $state(false);
  let shown = 0;

  let editing = $state<{
    id: string;
    participantName: string;
    participantAge: number | null;
    participantGender: ParticipantGender | null;
    rawMetrics: RawMetrics;
  } | null>(null);
  let editOpen = $state(false);

  const deleted = () => {
    // Deleting the only result on a later page would otherwise leave that page empty.
    if (shown === 1 && offset > 0) offset -= PAGE_SIZE;
    else reloadToken += 1;
  };
</script>

<BackLink to={ROUTES.manageSpace} params={{ id }}>{m.challenge_all()}</BackLink>

{#await header}
  <Skeleton class="h-10 w-64" />
  <Skeleton class="h-64 w-full" />
{:then { challenge, config }}
  <div class="space-y-1">
    <h1 class="text-2xl font-semibold tracking-tight">{challenge.title}</h1>
    <p class="text-muted-foreground text-sm">{m.result_submitted_newest_first()}</p>
  </div>

  <!-- Outside the results `{#await}`, so reloading does not tear it down while it is closing. -->
  <EditResultDialog bind:open={editOpen} result={editing} {config} onsaved={() => (reloadToken += 1)} />

  <section class="space-y-3">
    <h2 class="text-lg font-medium">
      {m.result_list_title()}
      {#await results then { total }}
        {#if total > 0}
          <Badge variant="secondary">{total}</Badge>
        {/if}
      {:catch}
        <!-- The failure is reported below. -->
      {/await}
    </h2>

    {#await results}
      <Skeleton class="h-64 w-full" />
    {:then { items, total }}
      {#each items as result (result.id)}
        <Card>
          <!-- Wraps, so on a narrow phone the buttons drop below the name instead of being cut off. -->
          <CardHeader class="flex flex-wrap items-start justify-between gap-2">
            <div class="space-y-1">
              <CardTitle class="text-base">{result.participantName}</CardTitle>
              <CardDescription>{formatDateTime(result.createdAt)}</CardDescription>
            </div>
            <div class="flex gap-2">
              <Button variant="outline" size="sm" onclick={() => ((editing = result), (editOpen = true))}>
                <PencilIcon />
                {m.common_edit()}
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onclick={() => ((selected = result), (shown = items.length), (deleteOpen = true))}
              >
                <Trash2Icon />
                {m.common_delete()}
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <ScoreBreakdown breakdown={result.scores} {config} />
          </CardContent>
        </Card>
      {:else}
        <p class="text-muted-foreground text-sm">{m.result_none_submitted()}</p>
      {/each}

      {#if total > PAGE_SIZE}
        <div class="flex items-center justify-between gap-2">
          <Button variant="outline" disabled={offset === 0} onclick={() => (offset -= PAGE_SIZE)}>{m.common_previous()}</Button>
          <span class="text-muted-foreground text-sm tabular-nums">
            {m.common_page_range({ from: offset + 1, to: offset + items.length, total })}
          </span>
          <Button variant="outline" disabled={offset + PAGE_SIZE >= total} onclick={() => (offset += PAGE_SIZE)}>
            {m.common_next()}
          </Button>
        </div>
      {/if}
    {:catch error}
      <Alert variant="destructive">
        <AlertTitle>{m.load_results()}</AlertTitle>
        <AlertDescription>{describeError(error)}</AlertDescription>
      </Alert>
    {/await}
  </section>
{:catch error}
  <Alert variant="destructive">
    <AlertTitle>{m.load_challenge()}</AlertTitle>
    <AlertDescription>{describeError(error)}</AlertDescription>
  </Alert>
{/await}

<DeleteResultDialog bind:open={deleteOpen} result={selected} ondeleted={deleted} />
