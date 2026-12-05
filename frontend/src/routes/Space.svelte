<script lang="ts">
  import { m } from "$lib/paraglide/messages";
  import { describeError } from "$lib/errors";
  import Rich from "$lib/components/Rich.svelte";
  import { slot } from "$lib/rich";
  import { api, unwrap } from "$lib/api";
  import { challengeStatus, formatChallengePeriod, STATUS_BADGES, STATUS_LABELS } from "$lib/challenge-status";
  import Link from "$lib/components/Link.svelte";
  import { Alert, AlertDescription, AlertTitle } from "$lib/components/ui/alert";
  import { Badge } from "$lib/components/ui/badge";
  import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "$lib/components/ui/card";
  import { Skeleton } from "$lib/components/ui/skeleton";
  import { buttonVariants } from "$lib/components/ui/button";
  import { ROUTES } from "$lib/routes";
  import { session } from "$lib/session.svelte";

  const participant = session.participant!;

  const data = $derived(
    (async () => {
      const [space, challenges] = await Promise.all([
        api.spaces[":id"].$get({ param: { id: participant.spaceId } }).then(unwrap),
        api.spaces[":id"].challenges.$get({ param: { id: participant.spaceId } }).then(unwrap),
      ]);
      return { space, challenges };
    })()
  );

  const GROUPS = [
    { key: "active", title: STATUS_LABELS.active, description: m.challenge_group_active_hint() },
    { key: "upcoming", title: STATUS_LABELS.upcoming, description: m.challenge_group_upcoming_hint() },
    { key: "finished", title: STATUS_LABELS.finished, description: m.challenge_group_finished_hint() },
  ] as const;
</script>

{#await data}
  <Skeleton class="h-10 w-64" />
  <Skeleton class="h-40 w-full" />
{:then { space, challenges }}
  <div class="space-y-1">
    <h1 class="text-2xl font-semibold tracking-tight">{space.title}</h1>
    <p class="text-muted-foreground text-sm">
      {#snippet who()}<span class="font-medium">{participant.name}</span>{/snippet}
      <Rich text={m.space_taking_part_as({ name: slot(0) })} parts={[who]} />
      {#if participant.age === null || participant.gender === null}
        · <Link to={ROUTES.myResults} class="underline underline-offset-4">{m.space_complete_details()}</Link>
      {/if}
    </p>
  </div>

  {#if challenges.length === 0}
    <p class="text-muted-foreground text-sm">{m.space_none_added()}</p>
  {/if}

  {#each GROUPS as group (group.key)}
    {@const inGroup = challenges.filter((challenge) => challengeStatus(challenge) === group.key)}
    {#if inGroup.length > 0}
      <section class="space-y-3">
        <div>
          <h2 class="text-lg font-medium">
            {group.title}
            <Badge variant="secondary">{inGroup.length}</Badge>
          </h2>
          <p class="text-muted-foreground text-sm">{group.description}</p>
        </div>

        {#each inGroup as challenge (challenge.id)}
          <Card>
            <CardHeader>
              <CardTitle class="flex flex-wrap items-center gap-2">
                {challenge.title}
                {#if group.key !== "active"}
                  <Badge variant="secondary">{STATUS_BADGES[group.key]}</Badge>
                {/if}
              </CardTitle>
              <CardDescription>
                {formatChallengePeriod(challenge)}
              </CardDescription>
            </CardHeader>

            {#if group.key !== "upcoming"}
              <CardContent class="flex flex-wrap gap-2">
                {#if group.key === "active"}
                  <Link to={ROUTES.challenge} params={{ id: challenge.id }} class={buttonVariants({ size: "sm" })}>{m.result_enter()}</Link>
                {:else if group.key === "finished"}
                  <Link to={ROUTES.challenge} params={{ id: challenge.id }} class={buttonVariants({ variant: "outline", size: "sm" })}>
                    {m.challenge_view_my_results()}
                  </Link>
                {/if}
                <Link to={ROUTES.leaderboard} params={{ id: challenge.id }} class={buttonVariants({ variant: "ghost", size: "sm" })}>
                  {m.leaderboard_link()}
                </Link>
              </CardContent>
            {/if}
          </Card>
        {/each}
      </section>
    {/if}
  {/each}
{:catch error}
  <Alert variant="destructive">
    <AlertTitle>{m.load_space()}</AlertTitle>
    <AlertDescription>{describeError(error)}</AlertDescription>
  </Alert>
{/await}
