<script lang="ts">
  import { m } from "$lib/paraglide/messages";
  import { formatMeasurement, formatNumber } from "$lib/format";
  import { exerciseTargets, joinTime, splitTime, type Exercise, type Scorable } from "shared";

  import { Input } from "$lib/components/ui/input";
  import { Label } from "$lib/components/ui/label";
  import { Badge } from "$lib/components/ui/badge";
  import { Card, CardContent } from "$lib/components/ui/card";

  type Props = {
    exercise: Exercise;
    participant: Scorable;
    /** Seconds for a `time` input, otherwise the raw measurement. `null` means not performed. */
    value: number | null;
    /** Points this value currently scores, computed by the parent from the shared scoring code. */
    points: number;
    maxPoints: number | null;
    passPoints: number | null;
  };

  let { exercise, participant, value = $bindable(), points, maxPoints, passPoints }: Props = $props();

  // A time exercise is stored as seconds but entered as minutes + seconds, like FIZO202's run field.
  // Seeded once, so that editing a stored result starts from its time.
  // svelte-ignore state_referenced_locally
  const initial = value === null ? null : splitTime(value);
  let minutes = $state<number | null>(initial?.minutes ?? null);
  let seconds = $state<number | null>(initial?.seconds ?? null);

  // The parent resets the value after a submit, which the two boxes have to follow.
  $effect(() => {
    if (value === null) {
      minutes = null;
      seconds = null;
    }
  });

  const onTimeInput = () => {
    value = joinTime(minutes, seconds);
  };

  const targets = $derived(exerciseTargets(exercise, participant));
  const passTarget = $derived(passPoints === null ? null : targets.find((t) => t.points === passPoints));
  const bestTarget = $derived(targets.length > 0 ? targets[targets.length - 1] : null);

  const reached = $derived(passPoints !== null && points >= passPoints);
  const UNIT_HINTS: Record<Exercise["unit"], () => string> = {
    reps: m.unit_hint_reps,
    seconds: m.unit_hint_seconds,
    kg: m.unit_hint_kg,
    meters: m.unit_hint_meters,
  };
  const unitHint = $derived(exercise.input === "time" ? m.unit_hint_time() : UNIT_HINTS[exercise.unit]());
</script>

<Card size="sm">
  <CardContent class="space-y-3">
    <div class="flex flex-wrap items-start justify-between gap-2">
      <div>
        <Label for="exercise-{exercise.key}" class="text-base">
          {exercise.name}
          {#if !exercise.required}
            <span class="text-muted-foreground text-xs font-normal">{m.result_optional()}</span>
          {/if}
        </Label>
        <p class="text-muted-foreground mt-0.5 text-xs">
          {unitHint} · {exercise.higherIsBetter ? m.result_higher_is_better() : m.result_lower_is_better()}
        </p>
      </div>

      {#if maxPoints !== null}
        <Badge variant={passPoints === null ? "secondary" : reached ? "default" : "destructive"}>
          {m.score_pts_of({ points: formatNumber(points), max: formatNumber(maxPoints) })}
        </Badge>
      {/if}
    </div>

    {#if exercise.input === "time"}
      <div class="flex items-end gap-2">
        <div class="flex-1 space-y-1.5">
          <Label for="exercise-{exercise.key}" class="text-muted-foreground text-xs">{m.result_minutes()}</Label>
          <Input
            id="exercise-{exercise.key}"
            type="number"
            min="0"
            inputmode="numeric"
            placeholder="0"
            class="h-11 text-base"
            bind:value={minutes}
            oninput={onTimeInput}
            required={exercise.required}
          />
        </div>
        <span class="pb-2 text-lg leading-none">:</span>
        <div class="flex-1 space-y-1.5">
          <Label for="exercise-{exercise.key}-seconds" class="text-muted-foreground text-xs">
            {m.result_seconds()}
          </Label>
          <Input
            id="exercise-{exercise.key}-seconds"
            type="number"
            min="0"
            max="59"
            inputmode="numeric"
            placeholder="00"
            class="h-11 text-base"
            bind:value={seconds}
            oninput={onTimeInput}
          />
        </div>
      </div>
    {:else}
      <Input
        id="exercise-{exercise.key}"
        type="number"
        min="0"
        inputmode="numeric"
        placeholder="0"
        class="h-11 text-base"
        bind:value
        required={exercise.required}
      />
    {/if}

    {#if passTarget || bestTarget}
      <p class="text-muted-foreground text-xs">
        {#if passTarget}
          <span class="font-medium">{m.score_pts({ points: formatNumber(passTarget.points) })}:</span>
          {formatMeasurement(exercise, passTarget.value)}
        {/if}
        {#if passTarget && bestTarget && bestTarget.points !== passTarget.points}
          <span class="mx-1">·</span>
        {/if}
        {#if bestTarget && bestTarget.points !== passTarget?.points}
          <span class="font-medium">{m.score_pts({ points: formatNumber(bestTarget.points) })}:</span>
          {formatMeasurement(exercise, bestTarget.value)}
        {/if}
      </p>
    {/if}
  </CardContent>
</Card>
