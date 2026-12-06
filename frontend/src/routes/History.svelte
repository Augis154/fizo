<script lang="ts">
  import { m } from "$lib/paraglide/messages";
  import { describeError } from "$lib/errors";
  import Rich from "$lib/components/display/Rich.svelte";
  import { slot } from "$lib/rich";
  import { formatDateTime, formatNumber } from "$lib/format";
  import ArrowDownIcon from "@lucide/svelte/icons/arrow-down";
  import ArrowUpIcon from "@lucide/svelte/icons/arrow-up";
  import { formatTime, parseTemplateConfig, type TemplateConfig } from "shared";

  import { api, unwrap } from "$lib/api";
  import ScoreBreakdown from "$lib/components/display/ScoreBreakdown.svelte";
  import { Alert, AlertDescription, AlertTitle } from "$lib/components/ui/alert";
  import { Badge } from "$lib/components/ui/badge";
  import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "$lib/components/ui/card";
  import { Skeleton } from "$lib/components/ui/skeleton";
  import Link from "$lib/components/layout/Link.svelte";
  import { buttonVariants } from "$lib/components/ui/button";
  import { ROUTES } from "$lib/routes";
  import { session } from "$lib/session.svelte";

  const stored = session.participant!;

  const data = (async () => {
    const [challenges, results] = await Promise.all([
      api.spaces[":id"].challenges.$get({ param: { id: stored.spaceId } }).then(unwrap),
      api.participants.me.results.$get().then(unwrap),
    ]);

    const challengeById = new Map(challenges.map((challenge) => [challenge.id, challenge]));

    // One template fetch per distinct template, not per challenge, so measurements can be
    // formatted with their units.
    const firstChallengeOfTemplate = new Map<string, string>();
    for (const challenge of challenges) {
      if (!firstChallengeOfTemplate.has(challenge.templateId)) {
        firstChallengeOfTemplate.set(challenge.templateId, challenge.id);
      }
    }

    const configs = new Map<string, TemplateConfig>(
      await Promise.all(
        [...firstChallengeOfTemplate].map(async ([templateId, challengeId]) => {
          const template = await api.challenges[":id"].template.$get({ param: { id: challengeId } }).then(unwrap);
          return [templateId, parseTemplateConfig(template.config)] as const;
        })
      )
    );

    // Group a participant's attempts under the challenge they belong to, oldest first inside each
    // group so progress reads forwards.
    const groups = [...challengeById.values()]
      .map((challenge) => ({
        challenge,
        config: configs.get(challenge.templateId),
        attempts: results
          .filter((result) => result.challengeId === challenge.id)
          .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()),
      }))
      .filter((group) => group.attempts.length > 0 && group.config)
      .sort(
        (a, b) =>
          new Date(b.attempts[b.attempts.length - 1].createdAt).getTime() -
          new Date(a.attempts[a.attempts.length - 1].createdAt).getTime()
      );

    return { groups, totalResults: results.length };
  })();
</script>

<h1 class="text-2xl font-semibold tracking-tight">{m.history_title()}</h1>

{#await data}
  <Skeleton class="h-64 w-full" />
{:then { groups, totalResults }}
  {#if totalResults === 0}
    {#snippet pick()}<Link to={ROUTES.space} class="underline underline-offset-4">
        {m.history_pick_open_challenge()}
      </Link>{/snippet}
    <p class="text-muted-foreground text-sm"><Rich text={m.history_empty({ link: slot(0) })} parts={[pick]} /></p>
  {/if}

  {#each groups as group (group.challenge.id)}
    {@const latest = group.attempts[group.attempts.length - 1]}
    {@const first = group.attempts[0]}
    {@const delta = group.attempts.length > 1 ? latest.scores.total - first.scores.total : null}
    <section class="space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="text-lg font-medium">
          {group.challenge.title}
          <Badge variant="secondary">{group.attempts.length}</Badge>
        </h2>
        <div class="flex items-center gap-2">
          {#if delta !== null && delta !== 0}
            {@const improved = latest.scores.lowerIsBetter ? delta < 0 : delta > 0}
            <Badge variant={improved ? "default" : "destructive"}>
              {#if improved}
                <ArrowUpIcon aria-label={m.history_increased()} />
              {:else}
                <ArrowDownIcon aria-label={m.history_decreased()} />
              {/if}
              {m.history_since_first({
                amount: latest.scores.lowerIsBetter ? formatTime(Math.abs(delta)) : formatNumber(Math.abs(delta)),
              })}
            </Badge>
          {/if}
          <Link
            to={ROUTES.challenge}
            params={{ id: group.challenge.id }}
            class={buttonVariants({ variant: "ghost", size: "sm" })}
          >
            {m.leaderboard_link()}
          </Link>
        </div>
      </div>

      {#each [...group.attempts].reverse() as attempt, index (attempt.id)}
        {@const previous = group.attempts[group.attempts.length - 2 - index]}
        {@const change = previous ? attempt.scores.total - previous.scores.total : 0}
        <Card>
          <CardHeader>
            <CardTitle class="flex flex-wrap items-center gap-2 text-base">
              {formatDateTime(attempt.createdAt)}
              {#if index === 0 && group.attempts.length > 1}
                <Badge variant="secondary">{m.challenge_latest()}</Badge>
              {/if}
            </CardTitle>
            {#if change !== 0}
              {@const improved = attempt.scores.lowerIsBetter ? change < 0 : change > 0}
              {@const amount = attempt.scores.lowerIsBetter
                ? formatTime(Math.abs(change))
                : formatNumber(Math.abs(change))}
              <CardDescription>
                {improved ? m.challenge_improved_by({ amount }) : m.challenge_down_by({ amount })}
              </CardDescription>
            {/if}
          </CardHeader>
          <CardContent>
            <ScoreBreakdown breakdown={attempt.scores} config={group.config!} previous={previous?.scores} />
          </CardContent>
        </Card>
      {/each}
    </section>
  {/each}
{:catch error}
  <Alert variant="destructive">
    <AlertTitle>{m.load_my_results()}</AlertTitle>
    <AlertDescription>{describeError(error)}</AlertDescription>
  </Alert>
{/await}
