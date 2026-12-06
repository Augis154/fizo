<script lang="ts">
  import { m } from "$lib/paraglide/messages";
  import { describeError } from "$lib/errors";
  import Rich from "$lib/components/display/Rich.svelte";
  import { slot } from "$lib/rich";
  import { missingScorableFields, scoreResult, type RawMetrics, type TemplateConfig } from "shared";
  import { toast } from "svelte-sonner";

  import { api, unwrap } from "$lib/api";
  import ExerciseField from "$lib/components/forms/ExerciseField.svelte";
  import Link from "$lib/components/layout/Link.svelte";
  import ScoreBreakdown from "$lib/components/display/ScoreBreakdown.svelte";
  import { ROUTES } from "$lib/routes";
  import { Alert, AlertDescription, AlertTitle } from "$lib/components/ui/alert";
  import { Button } from "$lib/components/ui/button";
  import { Card, CardContent } from "$lib/components/ui/card";
  import type { SessionParticipant } from "$lib/session.svelte";

  type Props = {
    challengeId: string;
    config: TemplateConfig;
    participant: SessionParticipant;
    /** Called after a successful submit so the parent can reload the attempt history. */
    onsubmitted: () => void;
  };

  let { challengeId, config, participant, onsubmitted }: Props = $props();

  // The form is remounted when the route changes, so seeding from `config` once is deliberate.
  // svelte-ignore state_referenced_locally
  let metrics = $state<RawMetrics>(Object.fromEntries(config.exercises.map((e) => [e.key, null])));
  let submitting = $state(false);

  // The same shared scoring code the API uses, so this preview matches what gets stored.
  const breakdown = $derived(scoreResult(config, metrics, participant));
  const scoreByKey = $derived(new Map(breakdown.exercises.map((score) => [score.key, score])));

  const missing = $derived(missingScorableFields(config, participant));

  // Whole sentences for each case, as the words around "age" and "gender" change with them.
  const missingCopy = $derived(
    missing.length > 1
      ? { title: m.result_missing_both_title(), text: m.result_missing_both_text }
      : missing[0] === "age"
        ? { title: m.result_missing_age_title(), text: m.result_missing_age_text }
        : { title: m.result_missing_gender_title(), text: m.result_missing_gender_text }
  );

  // Before anything is entered, a "Failed" verdict on an empty form is just noise.
  const started = $derived(Object.values(metrics).some((value) => value !== null));

  const incomplete = $derived(
    config.exercises.filter((exercise) => exercise.required && metrics[exercise.key] === null)
  );

  const submit = async (event: SubmitEvent) => {
    event.preventDefault();
    if (submitting) return;
    submitting = true;
    try {
      await unwrap(
        await api.challenges[":id"].results.$post({ param: { id: challengeId }, json: { rawMetrics: metrics } })
      );
      toast.success(m.result_saved());
      metrics = Object.fromEntries(config.exercises.map((e) => [e.key, null]));
      onsubmitted();
    } catch (error) {
      toast.error(describeError(error, m.result_save_failed()));
    } finally {
      submitting = false;
    }
  };
</script>

{#snippet details()}<Link to={ROUTES.myDetails} class="underline underline-offset-4">
    {m.result_add_details()}
  </Link>{/snippet}

<form class="fill-height flex flex-1 flex-col gap-4" onsubmit={submit}>
  {#if missing.length > 0}
    <Alert variant="destructive">
      <AlertTitle>{missingCopy.title}</AlertTitle>
      <AlertDescription>
        <Rich text={missingCopy.text({ link: slot(0) })} parts={[details]} />
      </AlertDescription>
    </Alert>
  {/if}

  <div class="space-y-3">
    {#each config.exercises as exercise (exercise.key)}
      {@const score = scoreByKey.get(exercise.key)}
      <ExerciseField
        {exercise}
        {participant}
        bind:value={metrics[exercise.key]}
        points={score?.points ?? 0}
        maxPoints={score?.maxPoints ?? null}
        passPoints={score?.passPoints ?? null}
      />
    {/each}
  </div>

  <!-- Pinned to the bottom so the running score and submit stay reachable on a phone. It covers
       whatever is behind it, so it is kept short and opaque: on a small screen the button label
       says how much is left instead of listing it underneath. -->
  <Card class="sticky bottom-2 mt-auto gap-0 py-0 shadow-lg sm:bottom-4">
    <CardContent class="space-y-2 py-3">
      <ScoreBreakdown {breakdown} {config} compact showVerdict={started} />
      <Button type="submit" size="lg" class="h-11 w-full sm:w-auto" disabled={submitting || incomplete.length > 0}>
        {#if submitting}
          {m.common_saving()}
        {:else if incomplete.length > 0}
          <span class="sm:hidden">{m.result_more_to_fill({ count: incomplete.length })}</span>
          <span class="hidden sm:inline">{m.result_submit()}</span>
        {:else}
          {m.result_submit()}
        {/if}
      </Button>
      {#if incomplete.length > 0}
        <p class="text-muted-foreground line-clamp-2 hidden text-xs sm:block">
          {m.result_still_needed({ names: incomplete.map((exercise) => exercise.name).join(", ") })}
        </p>
      {/if}
    </CardContent>
  </Card>
</form>
