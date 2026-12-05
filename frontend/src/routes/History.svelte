<script lang="ts">
  import { m } from "$lib/paraglide/messages";
  import { describeError } from "$lib/errors";
  import Rich from "$lib/components/Rich.svelte";
  import { slot } from "$lib/rich";
  import { formatDateTime, formatNumber } from "$lib/format";
  import ArrowDownIcon from "@lucide/svelte/icons/arrow-down";
  import ArrowUpIcon from "@lucide/svelte/icons/arrow-up";
  import { formatTime, parseTemplateConfig, type TemplateConfig } from "shared";
  import { toast } from "svelte-sonner";

  import { api, unwrap } from "$lib/api";
  import ScoreBreakdown from "$lib/components/ScoreBreakdown.svelte";
  import GenderSelect from "$lib/components/GenderSelect.svelte";
  import { Alert, AlertDescription, AlertTitle } from "$lib/components/ui/alert";
  import { Badge } from "$lib/components/ui/badge";
  import { Button } from "$lib/components/ui/button";
  import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "$lib/components/ui/card";
  import { Input } from "$lib/components/ui/input";
  import { Label } from "$lib/components/ui/label";
  import { Skeleton } from "$lib/components/ui/skeleton";
  import Link from "$lib/components/Link.svelte";
  import { buttonVariants } from "$lib/components/ui/button";
  import { ROUTES } from "$lib/routes";
  import { session } from "$lib/session.svelte";

  const stored = session.participant!;

  let name = $state(stored.name);
  let age = $state<number | null>(stored.age);
  let gender = $state(stored.gender);
  let saving = $state(false);

  let reloadToken = $state(0);

  const data = $derived.by(() => {
    reloadToken;
    return (async () => {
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
  });

  const save = async (event: SubmitEvent) => {
    event.preventDefault();
    if (saving) return;
    saving = true;
    try {
      const updated = await unwrap(
        await api.participants.me.$patch({ json: { name: name.trim(), age, gender } })
      );
      session.setParticipant({
        id: updated.id,
        spaceId: updated.spaceId,
        name: updated.name,
        age: updated.age,
        gender: updated.gender,
      });
      toast.success(m.history_details_saved());
      // Scores already stored keep their snapshot; only new results use the updated details.
      reloadToken += 1;
    } catch (error) {
      toast.error(describeError(error, m.history_details_save_failed()));
    } finally {
      saving = false;
    }
  };

  const changed = $derived(name.trim() !== stored.name || age !== stored.age || gender !== stored.gender);
</script>

<div class="space-y-1">
  <h1 class="text-2xl font-semibold tracking-tight">{m.history_title()}</h1>
  <p class="text-muted-foreground text-sm">{m.history_subtitle()}</p>
</div>

<Card>
  <CardHeader>
    <CardTitle class="text-base">{m.history_your_details()}</CardTitle>
    <CardDescription>
      {m.history_details_hint()}
    </CardDescription>
  </CardHeader>

  <CardContent>
    <form class="space-y-4" onsubmit={save}>
      <div class="grid gap-4 sm:grid-cols-3">
        <div class="space-y-1.5">
          <Label for="me-name">{m.common_name()}</Label>
          <Input id="me-name" class="h-11 text-base" bind:value={name} required maxlength={255} />
        </div>
        <div class="space-y-1.5">
          <Label for="me-age">{m.common_age()}</Label>
          <Input id="me-age" type="number" min="1" max="120" inputmode="numeric" class="h-11 text-base" bind:value={age} />
        </div>
        <div class="space-y-1.5">
          <Label for="me-gender">{m.gender_label()}</Label>
          <GenderSelect id="me-gender" bind:value={gender} />
        </div>
      </div>

      <Button type="submit" size="lg" class="h-11 w-full sm:w-auto" disabled={saving || !changed || name.trim() === ""}>
        {saving ? m.common_saving() : m.history_save_details()}
      </Button>
    </form>
  </CardContent>
</Card>

{#await data}
  <Skeleton class="h-64 w-full" />
{:then { groups, totalResults }}
  {#if totalResults === 0}
    {#snippet pick()}<Link to={ROUTES.space} class="underline underline-offset-4">{m.history_pick_open_challenge()}</Link>{/snippet}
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
              {m.history_since_first({ amount: latest.scores.lowerIsBetter ? formatTime(Math.abs(delta)) : formatNumber(Math.abs(delta)) })}
            </Badge>
          {/if}
          <Link
            to={ROUTES.leaderboard}
            params={{ id: group.challenge.id }}
            class={buttonVariants({ variant: "ghost", size: "sm" })}
          >
            {m.leaderboard_link()}
          </Link>
        </div>
      </div>

      {#each [...group.attempts].reverse() as attempt (attempt.id)}
        <Card>
          <CardHeader>
            <CardTitle class="text-base">{formatDateTime(attempt.createdAt)}</CardTitle>
          </CardHeader>
          <CardContent>
            <ScoreBreakdown breakdown={attempt.scores} config={group.config!} />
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
