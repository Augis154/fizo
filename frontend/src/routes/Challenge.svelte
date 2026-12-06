<script lang="ts">
  import { m } from "$lib/paraglide/messages";
  import { describeError } from "$lib/errors";
  import { formatMeasurement, formatNumber, formatPoints } from "$lib/format";
  import ArrowDownIcon from "@lucide/svelte/icons/arrow-down";
  import ArrowUpIcon from "@lucide/svelte/icons/arrow-up";
  import { formatTime, parseTemplateConfig, ParticipantGender } from "shared";

  import HistoryIcon from "@lucide/svelte/icons/history";
  import PlusIcon from "@lucide/svelte/icons/plus";
  import { api, unwrap } from "$lib/api";
  import { challengeStatus } from "$lib/challenge-status";
  import { GENDER_LABELS } from "$lib/components/GenderSelect.svelte";
  import BackLink from "$lib/components/BackLink.svelte";
  import { Alert, AlertDescription, AlertTitle } from "$lib/components/ui/alert";
  import { Badge } from "$lib/components/ui/badge";
  import { Button, buttonVariants } from "$lib/components/ui/button";
  import { Card, CardDescription, CardHeader, CardTitle } from "$lib/components/ui/card";
  import { Label } from "$lib/components/ui/label";
  import { Select, SelectContent, SelectItem, SelectTrigger } from "$lib/components/ui/select";
  import { Skeleton } from "$lib/components/ui/skeleton";
  import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "$lib/components/ui/table";
  import Link from "$lib/components/Link.svelte";
  import { ROUTES } from "$lib/routes";
  import { session } from "$lib/session.svelte";

  let { id }: { id: string } = $props();

  const participant = session.participant!;
  const PAGE_SIZE = 20;
  const genderLabels = { all: m.leaderboard_everyone(), ...GENDER_LABELS };

  type SortKey = "rank" | "name" | "exercise";

  let gender = $state<"all" | ParticipantGender>("all");
  let sort = $state<SortKey>("rank");
  let exerciseKey = $state<string | undefined>(undefined);
  /** `undefined` leaves the direction to the API, which puts the best entries first. */
  let order = $state<"asc" | "desc" | undefined>(undefined);
  let offset = $state(0);

  const fetchResults = (query: Parameters<(typeof api.challenges)[":id"]["results"]["$get"]>[0]["query"]) =>
    api.challenges[":id"].results.$get({ param: { id }, query }).then(unwrap);

  // Loaded once per challenge, independently of the table's filters and page.
  const header = $derived(
    (async () => {
      const [challenge, template, mine] = await Promise.all([
        api.challenges[":id"].$get({ param: { id } }).then(unwrap),
        api.challenges[":id"].template.$get({ param: { id } }).then(unwrap),
        fetchResults({ best: "true", participantId: participant.id, limit: "1" }),
      ]);

      const config = parseTemplateConfig(template.config);
      return { challenge, template, config, lowerIsBetter: config.aggregate.kind === "rawTimeSum", mine };
    })()
  );

  type Page = Awaited<ReturnType<typeof fetchResults>> & { exerciseKey: string | undefined };

  // The last page that arrived stays on screen, dimmed, while the next one loads, so changing the
  // sort, filter or page does not flash a skeleton. It carries the exercise it was sorted by, so
  // the headings never run ahead of the rows.
  let shown = $state<Page>();
  let loadError = $state<unknown>();
  let loading = $state(true);

  $effect(() => {
    const exercise = sort === "exercise" ? exerciseKey : undefined;
    const request = fetchResults({
      best: "true",
      limit: String(PAGE_SIZE),
      offset: String(offset),
      gender: gender === "all" ? undefined : gender,
      sort,
      exercise: exerciseKey,
      order,
    });
    let stale = false;
    loading = true;
    request
      .then((result) => {
        if (stale) return;
        shown = { ...result, exerciseKey: exercise };
        loadError = undefined;
      })
      .catch((error) => {
        if (!stale) loadError = error;
      })
      .finally(() => {
        if (!stale) loading = false;
      });
    return () => {
      stale = true;
    };
  });

  /** `defaultDirection` mirrors the API's choice, so that a second click can reverse it. */
  const toggleSort = (key: SortKey, defaultDirection: "asc" | "desc", exercise?: string) => {
    if (sort === key && exerciseKey === exercise) {
      order = (order ?? defaultDirection) === "asc" ? "desc" : "asc";
    } else {
      sort = key;
      exerciseKey = exercise;
      order = undefined;
    }
    offset = 0;
  };

  const TOTAL = "__total";
  const sortChoice = $derived(sort === "exercise" && exerciseKey ? exerciseKey : TOTAL);

  const selectSort = (
    value: string,
    exercises: { key: string; scoring: { kind: string }; higherIsBetter: boolean }[]
  ) => {
    const exercise = exercises.find((e) => e.key === value);
    if (exercise) {
      sort = "exercise";
      exerciseKey = exercise.key;
    } else {
      sort = "rank";
      exerciseKey = undefined;
    }
    order = undefined;
    offset = 0;
  };

  const exerciseDirection = (exercise: { scoring: { kind: string }; higherIsBetter: boolean }) =>
    exercise.scoring.kind === "none" && !exercise.higherIsBetter ? "asc" : "desc";
</script>

{#snippet sortIndicator(key: SortKey, defaultDirection: "asc" | "desc", exercise?: string, before = false)}
  <!-- Positioned against the heading button, so it takes no width and centres on the label's line.
       Right-aligned headings put it before the text, where it spills into the gap rather than past
       the table's edge. -->
  {#if sort === key && exerciseKey === exercise}
    {@const position = before ? "right-full mr-1" : "left-full ml-1"}
    {#if (order ?? defaultDirection) === "asc"}
      <ArrowUpIcon
        class="absolute top-1/2 size-3.5 -translate-y-1/2 {position}"
        aria-label={m.leaderboard_ascending()}
      />
    {:else}
      <ArrowDownIcon
        class="absolute top-1/2 size-3.5 -translate-y-1/2 {position}"
        aria-label={m.leaderboard_descending()}
      />
    {/if}
  {/if}
{/snippet}

<BackLink to={ROUTES.space}>{m.challenge_all()}</BackLink>

{#await header}
  <Skeleton class="h-10 w-64" />
  <Skeleton class="h-64 w-full" />
{:then { challenge, template, config, lowerIsBetter, mine }}
  <div class="space-y-1">
    <h1 class="text-2xl font-semibold tracking-tight">{challenge.title}</h1>
    <p class="text-muted-foreground text-sm">{m.leaderboard_subtitle({ template: template.title })}</p>
  </div>

  <div class="flex flex-wrap gap-2">
    {#if challengeStatus(challenge) === "active"}
      <Link to={ROUTES.submitResult} params={{ id }} class={buttonVariants({ size: "sm" })}>
        <PlusIcon />
        {m.result_enter()}
      </Link>
    {/if}
    <Link to={ROUTES.challengeResults} params={{ id }} class={buttonVariants({ variant: "outline", size: "sm" })}>
      <HistoryIcon />
      {m.challenge_your_attempts()}
    </Link>
  </div>

  {#if mine.items[0]}
    <Card>
      <CardHeader>
        <CardTitle class="text-base">{m.leaderboard_your_position()}</CardTitle>
        <CardDescription>
          {m.leaderboard_position({
            rank: mine.items[0].rank,
            total: mine.rankedTotal,
            score: lowerIsBetter
              ? formatTime(Number(mine.items[0].totalScore))
              : formatPoints(Number(mine.items[0].totalScore)),
          })}
        </CardDescription>
      </CardHeader>
    </Card>
  {/if}

  <section class="space-y-3">
    <h2 class="text-lg font-medium">
      {m.leaderboard_rankings()}
      {#if mine.rankedTotal > 0}
        <Badge variant="secondary">{mine.rankedTotal}</Badge>
      {/if}
    </h2>

    <div class="grid grid-cols-[3fr_2fr] items-end gap-2 sm:flex sm:flex-wrap sm:gap-3">
      <div class="space-y-1.5 sm:hidden">
        <Label for="sort-by">{m.leaderboard_rank_by()}</Label>
        <Select type="single" bind:value={() => sortChoice, (value) => selectSort(value, config.exercises)}>
          <SelectTrigger id="sort-by" class="w-full text-base data-[size=default]:h-11 sm:w-64">
            {sortChoice === TOTAL
              ? lowerIsBetter
                ? m.leaderboard_time()
                : m.leaderboard_total()
              : config.exercises.find((e) => e.key === sortChoice)?.name}
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={TOTAL} label={lowerIsBetter ? m.leaderboard_time() : m.leaderboard_total()} />
            {#each config.exercises as exercise (exercise.key)}
              <SelectItem value={exercise.key} label={exercise.name} />
            {/each}
          </SelectContent>
        </Select>
      </div>
      <div class="space-y-1.5">
        <Label for="filter-gender">{m.gender_label()}</Label>
        <Select type="single" bind:value={() => gender, (value) => ((gender = value as typeof gender), (offset = 0))}>
          <SelectTrigger id="filter-gender" class="w-full text-base data-[size=default]:h-11 sm:w-36">
            {genderLabels[gender]}
          </SelectTrigger>
          <SelectContent>
            {#each Object.entries(genderLabels) as [value, label] (value)}
              <SelectItem {value} {label} />
            {/each}
          </SelectContent>
        </Select>
      </div>
    </div>

    {#if loadError}
      <Alert variant="destructive">
        <AlertTitle>{m.load_results()}</AlertTitle>
        <AlertDescription>{describeError(loadError)}</AlertDescription>
      </Alert>
    {:else if !shown}
      <Skeleton class="h-64 w-full" />
    {:else}
      {@const { items, total } = shown}
      {@const totalLabel = lowerIsBetter ? m.leaderboard_time() : m.leaderboard_total()}
      {@const focus = config.exercises.find((e) => e.key === shown?.exerciseKey)}
      {#if total === 0}
        <p class="text-muted-foreground text-sm">
          {gender === "all" ? m.leaderboard_first_to_submit() : m.leaderboard_nobody_matches()}
        </p>
      {:else}
        <Card class={["py-0 transition-opacity", loading && "opacity-60"]} aria-busy={loading}>
          <div class="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead class="w-10 text-right">#</TableHead>
                  <TableHead class="bg-card sticky left-0 pl-6">
                    <button type="button" class="relative font-medium" onclick={() => toggleSort("name", "asc")}>
                      {@render sortIndicator("name", "asc", undefined, true)}
                      {m.leaderboard_participant()}
                    </button>
                  </TableHead>
                  {#each config.exercises as exercise (exercise.key)}
                    <!-- Exercise names may wrap so the table fits without scrolling under the pinned total. -->
                    <TableHead class="hidden text-right whitespace-normal sm:table-cell">
                      <button
                        type="button"
                        class="relative font-medium"
                        onclick={() => toggleSort("exercise", exerciseDirection(exercise), exercise.key)}
                      >
                        {@render sortIndicator("exercise", exerciseDirection(exercise), exercise.key, true)}
                        {exercise.name}
                      </button>
                    </TableHead>
                  {/each}
                  <!-- With an exercise in its place the heading is as wide as the column, so its arrow needs room of its own. -->
                  <TableHead class={["bg-card sticky right-0 border-l text-right", focus && "max-sm:pl-6"]}>
                    {#if focus}
                      <!-- On phones the exercise takes the total's place, so this heading sorts by it. -->
                      <button
                        type="button"
                        class="relative font-medium sm:hidden"
                        onclick={() => toggleSort("exercise", exerciseDirection(focus), focus.key)}
                      >
                        {@render sortIndicator("exercise", exerciseDirection(focus), focus.key, true)}
                        {focus.name}
                      </button>
                    {/if}
                    <button
                      type="button"
                      class={["relative font-medium", focus && "max-sm:hidden"]}
                      onclick={() => toggleSort("rank", "asc")}
                    >
                      {@render sortIndicator("rank", "asc", undefined, true)}
                      {totalLabel}
                    </button>
                  </TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {#each items as entry (entry.id)}
                  {@const mine = entry.participantId === participant.id}
                  <!-- Pinned cells are opaque so scrolled cells pass beneath them, so they repeat the row's highlight. -->
                  {@const pinned = mine ? "bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))]" : "bg-card"}
                  {#snippet total()}
                    {lowerIsBetter ? formatTime(Number(entry.totalScore)) : formatNumber(Number(entry.totalScore))}
                    {#if entry.scores.passed === false}
                      <Badge variant="destructive">{m.score_failed()}</Badge>
                    {/if}
                  {/snippet}
                  <TableRow class={mine ? "bg-muted/50" : undefined}>
                    <TableCell class="text-muted-foreground text-right tabular-nums">{entry.rank}</TableCell>
                    <TableCell
                      class={["sticky left-0 pl-6 font-medium max-sm:whitespace-normal max-sm:wrap-anywhere", pinned]}
                    >
                      {entry.participantName}
                      {#if mine}
                        <Badge variant="secondary">{m.leaderboard_you()}</Badge>
                      {/if}
                    </TableCell>

                    {#each config.exercises as exercise (exercise.key)}
                      {@const score = entry.scores.exercises.find((e) => e.key === exercise.key)}
                      <!-- The measurement may wrap under the points so the table fits. -->
                      <TableCell class="hidden text-right tabular-nums whitespace-normal sm:table-cell">
                        {#if !score}
                          —
                        {:else if score.maxPoints === null}
                          {formatMeasurement(exercise, score.value)}
                        {:else}
                          {formatNumber(score.points)}
                          <span class="text-muted-foreground text-xs">
                            ({formatMeasurement(exercise, score.value)})
                          </span>
                        {/if}
                      </TableCell>
                    {/each}

                    <TableCell class={["sticky right-0 border-l text-right font-semibold tabular-nums", pinned]}>
                      {#if focus}
                        {@const score = entry.scores.exercises.find((e) => e.key === focus.key)}
                        <!-- Wider screens already show the exercise's own column, so only phones swap it in. -->
                        <span class="sm:hidden">
                          {#if !score}
                            —
                          {:else if score.maxPoints === null}
                            {formatMeasurement(focus, score.value)}
                          {:else}
                            {formatNumber(score.points)}
                            <span class="text-muted-foreground text-xs">({formatMeasurement(focus, score.value)})</span>
                          {/if}
                        </span>
                        <span class="max-sm:hidden">{@render total()}</span>
                      {:else}
                        {@render total()}
                      {/if}
                    </TableCell>
                  </TableRow>
                {/each}
              </TableBody>
            </Table>
          </div>
        </Card>

        {#if total > PAGE_SIZE}
          <div class="flex items-center justify-between gap-2">
            <Button variant="outline" disabled={offset === 0} onclick={() => (offset -= PAGE_SIZE)}>
              {m.common_previous()}
            </Button>
            <span class="text-muted-foreground text-sm tabular-nums">
              {m.common_page_range({ from: offset + 1, to: offset + items.length, total })}
            </span>
            <Button variant="outline" disabled={offset + PAGE_SIZE >= total} onclick={() => (offset += PAGE_SIZE)}>
              {m.common_next()}
            </Button>
          </div>
        {/if}

        <p class="text-muted-foreground text-xs">
          {m.leaderboard_note()}
          <span class="sm:hidden">{m.leaderboard_note_phone()}</span>
        </p>
      {/if}
    {/if}
  </section>
{:catch error}
  <Alert variant="destructive">
    <AlertTitle>{m.load_leaderboard()}</AlertTitle>
    <AlertDescription>{describeError(error)}</AlertDescription>
  </Alert>
{/await}
