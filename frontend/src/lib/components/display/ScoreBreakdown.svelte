<script lang="ts">
  import { m } from "$lib/paraglide/messages";
  import { formatMeasurement, formatNumber } from "$lib/format";
  import ArrowDownIcon from "@lucide/svelte/icons/arrow-down";
  import ArrowUpIcon from "@lucide/svelte/icons/arrow-up";
  import { formatTime, type ScoreBreakdown, type TemplateConfig } from "shared";

  import { Badge } from "$lib/components/ui/badge";
  import { Separator } from "$lib/components/ui/separator";

  type Props = {
    breakdown: ScoreBreakdown;
    config: TemplateConfig;
    /** Hides the per-exercise rows, leaving just the total. */
    compact?: boolean;
    /** Set false to hide the pass/fail verdict, e.g. on a form nothing has been entered into yet. */
    showVerdict?: boolean;
    /** An earlier attempt at the same challenge; each exercise then shows its change since. */
    previous?: ScoreBreakdown;
  };

  let { breakdown, config, compact = false, showVerdict = true, previous }: Props = $props();

  const inputByKey = $derived(new Map(config.exercises.map((e) => [e.key, e])));

  const previousByKey = $derived(new Map(previous?.exercises.map((e) => [e.key, e.value])));

  /** The measurement change since the previous attempt, or `null` when there is nothing to compare. */
  const change = (key: string, value: number | null) => {
    const before = previousByKey.get(key);
    const exercise = inputByKey.get(key);
    if (!exercise || value === null || before == null || value === before) return null;
    const up = value > before;
    return {
      up,
      improved: up === exercise.higherIsBetter,
      amount: formatMeasurement(exercise, Math.abs(value - before)),
    };
  };

  /** A raw-time total is a duration; a points total is a number out of `maxTotal`. */
  const formatTotal = (value: number) => (breakdown.lowerIsBetter ? formatTime(value) : formatNumber(value));
</script>

<div class="space-y-3">
  {#if !compact}
    {#each breakdown.exercises as score (score.key)}
      {@const exercise = inputByKey.get(score.key)}
      {@const diff = change(score.key, score.value)}
      <div class="flex items-center justify-between gap-3 text-sm">
        <span class="min-w-0 flex-1 truncate">{score.name}</span>
        <span class="flex flex-col items-end tabular-nums">
          {exercise ? formatMeasurement(exercise, score.value) : score.value === null ? "—" : formatNumber(score.value)}
          {#if diff}
            <span class={["flex items-center gap-0.5 text-xs", diff.improved ? "text-primary" : "text-destructive"]}>
              {#if diff.up}
                <ArrowUpIcon class="size-3" aria-label={m.history_increased()} />
              {:else}
                <ArrowDownIcon class="size-3" aria-label={m.history_decreased()} />
              {/if}
              {diff.amount}
            </span>
          {/if}
        </span>
        {#if score.maxPoints !== null}
          <Badge
            class="w-20 justify-center"
            variant={score.passed === null ? "secondary" : score.passed ? "default" : "destructive"}
          >
            {m.score_pts({ points: formatNumber(score.points) })}
          </Badge>
        {/if}
      </div>
    {/each}

    <Separator />
  {/if}

  <div class="flex items-center justify-between gap-3">
    <span class="font-medium">
      {breakdown.lowerIsBetter ? m.score_total_time() : m.score_total()}
    </span>
    <span class="flex items-center gap-2">
      <span class="text-lg font-semibold tabular-nums">
        {formatTotal(breakdown.total)}{#if breakdown.maxTotal !== null}<span class="text-muted-foreground text-sm">
            &nbsp;/ {formatNumber(breakdown.maxTotal)}
          </span>{/if}
      </span>
      {#if breakdown.passed !== null && showVerdict}
        <Badge variant={breakdown.passed ? "default" : "destructive"}>
          {breakdown.passed ? m.score_passed() : m.score_failed()}
        </Badge>
      {/if}
    </span>
  </div>

  {#if breakdown.passed === false && showVerdict}
    <!-- A template can require a per-exercise mark, an overall mark, or both; say which is short. -->
    {@const failing = breakdown.exercises.filter((score) => score.passed === false)}
    {@const totalShort =
      breakdown.passTotal !== null &&
      (breakdown.lowerIsBetter
        ? breakdown.total <= 0 || breakdown.total > breakdown.passTotal
        : breakdown.total < breakdown.passTotal)}
    <!-- The compact form sits in pinned bars, where a phone has no room for the explanation. -->
    <p class={["text-muted-foreground line-clamp-2 text-xs", compact && "hidden sm:[display:-webkit-box]"]}>
      {#if failing.length > 0}
        {m.score_below_pass_mark({ names: failing.map((score) => score.name).join(", ") })}
      {/if}
      {#if totalShort && breakdown.passTotal !== null}
        {breakdown.lowerIsBetter
          ? m.score_finish_within({ time: formatTime(breakdown.passTotal) })
          : m.score_points_needed({ count: breakdown.passTotal, shown: formatNumber(breakdown.passTotal) })}
      {/if}
    </p>
  {/if}
</div>
