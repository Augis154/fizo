<script lang="ts">
  import { api, unwrap } from "$lib/api";
  import { challengeStatus, STATUS_LABELS } from "$lib/challenge-status";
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

  const formatDate = (value: string) => new Date(value).toLocaleDateString();

  const GROUPS = [
    { key: "active", title: STATUS_LABELS.active, description: "You can submit results for these." },
    { key: "upcoming", title: STATUS_LABELS.upcoming, description: "Not open for results yet." },
    { key: "finished", title: STATUS_LABELS.finished, description: "Closed, but the leaderboards remain." },
  ] as const;
</script>

{#await data}
  <Skeleton class="h-10 w-64" />
  <Skeleton class="h-40 w-full" />
{:then { space, challenges }}
  <div class="space-y-1">
    <h1 class="text-2xl font-semibold tracking-tight">{space.title}</h1>
    <p class="text-muted-foreground text-sm">
      Taking part as <span class="font-medium">{participant.name}</span>
      {#if participant.age === null || participant.gender === null}
        · <Link to={ROUTES.myResults} class="underline underline-offset-4">complete your details</Link>
      {/if}
    </p>
  </div>

  {#if challenges.length === 0}
    <p class="text-muted-foreground text-sm">The organiser has not added any challenges to this space.</p>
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
                  <Badge variant="secondary">{group.title}</Badge>
                {/if}
              </CardTitle>
              <CardDescription>
                {formatDate(challenge.startDate)} – {formatDate(challenge.endDate)}
              </CardDescription>
            </CardHeader>

            {#if group.key !== "upcoming"}
              <CardContent class="flex flex-wrap gap-2">
                {#if group.key === "active"}
                  <Link to={ROUTES.challenge} params={{ id: challenge.id }} class={buttonVariants({ size: "sm" })}>Enter result</Link>
                {:else if group.key === "finished"}
                  <Link to={ROUTES.challenge} params={{ id: challenge.id }} class={buttonVariants({ variant: "outline", size: "sm" })}>
                    View my results
                  </Link>
                {/if}
                <Link to={ROUTES.leaderboard} params={{ id: challenge.id }} class={buttonVariants({ variant: "ghost", size: "sm" })}>
                  Leaderboard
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
    <AlertTitle>Could not load this space</AlertTitle>
    <AlertDescription>{error.message}</AlertDescription>
  </Alert>
{/await}
