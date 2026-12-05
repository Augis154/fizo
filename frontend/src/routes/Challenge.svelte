<script lang="ts">
  import { m } from "$lib/paraglide/messages";
  import { describeError } from "$lib/errors";
  import { formatDateTime, formatNumber } from "$lib/format";
  import { formatTime, parseTemplateConfig } from "shared";

  import { api, unwrap } from "$lib/api";
  import { challengeStatus, formatChallengePeriod } from "$lib/challenge-status";
  import BackLink from "$lib/components/BackLink.svelte";
  import ResultForm from "$lib/components/ResultForm.svelte";
  import ScoreBreakdown from "$lib/components/ScoreBreakdown.svelte";
  import { Alert, AlertDescription, AlertTitle } from "$lib/components/ui/alert";
  import { Badge } from "$lib/components/ui/badge";
  import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "$lib/components/ui/card";
  import { Skeleton } from "$lib/components/ui/skeleton";
  import Link from "$lib/components/Link.svelte";
  import { buttonVariants } from "$lib/components/ui/button";
  import { ROUTES } from "$lib/routes";
  import { session } from "$lib/session.svelte";

  let { id }: { id: string } = $props();

  const participant = session.participant!;

  // Bumped after a submit to re-run the loader.
  let reloadToken = $state(0);

  const data = $derived.by(() => {
    reloadToken;
    return (async () => {
      const [challenge, template, results] = await Promise.all([
        api.challenges[":id"].$get({ param: { id } }).then(unwrap),
        api.challenges[":id"].template.$get({ param: { id } }).then(unwrap),
        api.participants.me.results.$get().then(unwrap),
      ]);

      return {
        challenge,
        template,
        config: parseTemplateConfig(template.config),
        attempts: results
          .filter((result) => result.challengeId === id)
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
      };
    })();
  });

</script>

<BackLink to={ROUTES.space}>{m.challenge_all()}</BackLink>

{#await data}
  <Skeleton class="h-10 w-64" />
  <Skeleton class="h-64 w-full" />
{:then { challenge, template, config, attempts }}
  <div class="space-y-1">
    <h1 class="text-2xl font-semibold tracking-tight">{challenge.title}</h1>
    <p class="text-muted-foreground text-sm">
      {template.title} · {formatChallengePeriod(challenge)}
    </p>
  </div>

  <div class="flex flex-wrap gap-2">
    <Link to={ROUTES.leaderboard} params={{ id }} class={buttonVariants({ variant: "outline" })}>{m.leaderboard_link()}</Link>
  </div>

  {@const status = challengeStatus(challenge)}
  {#if status === "active"}
    <ResultForm challengeId={id} {config} {participant} onsubmitted={() => (reloadToken += 1)} />
  {:else}
    <Alert>
      <AlertTitle>{status === "upcoming" ? m.challenge_upcoming_title() : m.challenge_finished_title()}</AlertTitle>
      <AlertDescription>{m.challenge_closed_text()}</AlertDescription>
    </Alert>
  {/if}

  <section class="space-y-3">
    <h2 class="text-lg font-medium">
      {m.challenge_your_attempts()}
      {#if attempts.length > 0}
        <Badge variant="secondary">{attempts.length}</Badge>
      {/if}
    </h2>

    {#if attempts.length === 0}
      <p class="text-muted-foreground text-sm">
        {m.challenge_no_attempts()}
      </p>
    {:else}
      {#each attempts as attempt, index (attempt.id)}
        {@const previous = attempts[index + 1]}
        {@const delta = previous ? attempt.scores.total - previous.scores.total : null}
        <Card>
          <CardHeader>
            <CardTitle class="flex flex-wrap items-center gap-2 text-base">
              {formatDateTime(attempt.createdAt)}
              {#if index === 0 && attempts.length > 1}
                <Badge variant="secondary">{m.challenge_latest()}</Badge>
              {/if}
            </CardTitle>
            {#if delta !== null && delta !== 0}
              <CardDescription>
                <!-- A raw-time total improves by going down, a points total by going up. -->
                {@const improved = attempt.scores.lowerIsBetter ? delta < 0 : delta > 0}
                {@const amount = attempt.scores.lowerIsBetter ? formatTime(Math.abs(delta)) : formatNumber(Math.abs(delta))}
                {improved ? m.challenge_improved_by({ amount }) : m.challenge_down_by({ amount })}
              </CardDescription>
            {/if}
          </CardHeader>
          <CardContent>
            <!-- The stored snapshot, so this shows how it was scored at the time. -->
            <ScoreBreakdown breakdown={attempt.scores} {config} />
          </CardContent>
        </Card>
      {/each}
    {/if}
  </section>
{:catch error}
  <Alert variant="destructive">
    <AlertTitle>{m.load_challenge()}</AlertTitle>
    <AlertDescription>{describeError(error)}</AlertDescription>
  </Alert>
{/await}
