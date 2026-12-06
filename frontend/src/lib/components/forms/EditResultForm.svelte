<script lang="ts">
  import { m } from "$lib/paraglide/messages";
  import { describeError } from "$lib/errors";
  import { scoreResult, type ParticipantGender, type RawMetrics, type TemplateConfig } from "shared";
  import { toast } from "svelte-sonner";

  import { api, unwrap } from "$lib/api";
  import ExerciseField from "$lib/components/forms/ExerciseField.svelte";
  import ScoreBreakdown from "$lib/components/display/ScoreBreakdown.svelte";
  import { Button } from "$lib/components/ui/button";
  import * as Dialog from "$lib/components/ui/dialog";

  type Props = {
    result: {
      id: string;
      participantAge: number | null;
      participantGender: ParticipantGender | null;
      rawMetrics: RawMetrics;
    };
    config: TemplateConfig;
    oncancel: () => void;
    onsaved: () => void;
  };

  let { result, config, oncancel, onsaved }: Props = $props();

  // Scored against the details of whoever submitted it, as the server will.
  const participant = $derived({ age: result.participantAge, gender: result.participantGender });

  // Seeded once on purpose. Keys follow the template, so ones it no longer has are left out.
  // svelte-ignore state_referenced_locally
  let metrics = $state<RawMetrics>(
    Object.fromEntries(config.exercises.map((e) => [e.key, result.rawMetrics[e.key] ?? null]))
  );
  let saving = $state(false);

  const breakdown = $derived(scoreResult(config, metrics, participant));
  const scoreByKey = $derived(new Map(breakdown.exercises.map((score) => [score.key, score])));
  const incomplete = $derived(
    config.exercises.filter((exercise) => exercise.required && metrics[exercise.key] === null)
  );

  const submit = async (event: SubmitEvent) => {
    event.preventDefault();
    if (saving) return;
    saving = true;
    try {
      await unwrap(
        await api["challenge-results"][":id"].$patch({ param: { id: result.id }, json: { rawMetrics: metrics } })
      );
      toast.success(m.result_updated());
      onsaved();
    } catch (error) {
      toast.error(describeError(error, m.result_update_failed()));
    } finally {
      saving = false;
    }
  };
</script>

<form class="space-y-4" onsubmit={submit}>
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

  <!-- Pinned to the bottom of the scrolling dialog, so the total and Save are never below the fold.
       The negative margins carry its background over the dialog's own padding. -->
  <div class="bg-popover sticky -bottom-6 -mx-6 -mb-6 space-y-3 border-t px-6 py-4">
    <ScoreBreakdown {breakdown} {config} compact />
    <Dialog.Footer class="flex-row justify-end">
      <Button type="button" variant="outline" onclick={oncancel}>{m.common_cancel()}</Button>
      <Button type="submit" disabled={saving || incomplete.length > 0}>
        {saving ? m.common_saving() : m.common_save()}
      </Button>
    </Dialog.Footer>
  </div>
</form>
