<script lang="ts">
  import { m } from "$lib/paraglide/messages";
  import { describeError } from "$lib/errors";
  import { formatMeasurement, formatNumber, formatPoints } from "$lib/format";
  import ArrowDownIcon from "@lucide/svelte/icons/arrow-down";
  import ArrowUpIcon from "@lucide/svelte/icons/arrow-up";
  import { formatTime, parseTemplateConfig, ParticipantGender } from "shared";

  import { api, unwrap } from "$lib/api";
  import { GENDER_LABELS } from "$lib/components/GenderSelect.svelte";
  import BackLink from "$lib/components/BackLink.svelte";
  import { Alert, AlertDescription, AlertTitle } from "$lib/components/ui/alert";
  import { Badge } from "$lib/components/ui/badge";
  import { Button, buttonVariants } from "$lib/components/ui/button";
  import { Card, CardDescription, CardHeader, CardTitle } from "$lib/components/ui/card";
  import { Input } from "$lib/components/ui/input";
  import { Label } from "$lib/components/ui/label";
  import { Select, SelectContent, SelectItem, SelectTrigger } from "$lib/components/ui/select";
  import { Skeleton } from "$lib/components/ui/skeleton";
  import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
  } from "$lib/components/ui/table";
  import Link from "$lib/components/Link.svelte";
  import { ROUTES } from "$lib/routes";
  import { session } from "$lib/session.svelte";

  let { id }: { id: string } = $props();

  const participant = session.participant!;
  const PAGE_SIZE = 20;
  const genderLabels = { all: m.leaderboard_everyone(), ...GENDER_LABELS };

  type SortKey = "rank" | "name" | "exercise";

  let gender = $state<"all" | ParticipantGender>("all");
  let minAge = $state("");
  let maxAge = $state("");
  let sort = $state<SortKey>("rank");
  let exerciseKey = $state<string | undefined>(undefined);
  /** `undefined` leaves the direction to the API, which puts the best entries first. */
  let order = $state<"asc" | "desc" | undefined>(undefined);
  let offset = $state(0);

  /** An age the API will accept, or nothing, so a half-typed value does not fail the request. */
  const ageParam = (value: string) => (/^\d+$/.test(value) && Number(value) <= 150 ? value : undefined);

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

  const page = $derived(
    fetchResults({
      best: "true",
      limit: String(PAGE_SIZE),
      offset: String(offset),
      gender: gender === "all" ? undefined : gender,
      minAge: ageParam(minAge),
      maxAge: ageParam(maxAge),
      sort,
      exercise: exerciseKey,
      order,
    })
  );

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

  const exerciseDirection = (exercise: { scoring: { kind: string }; higherIsBetter: boolean }) =>
    exercise.scoring.kind === "none" && !exercise.higherIsBetter ? "asc" : "desc";

</script>

{#snippet sortIndicator(key: SortKey, defaultDirection: "asc" | "desc", exercise?: string)}
  {#if sort === key && exerciseKey === exercise}
    {#if (order ?? defaultDirection) === "asc"}
      <ArrowUpIcon class="inline size-3.5" aria-label={m.leaderboard_ascending()} />
    {:else}
      <ArrowDownIcon class="inline size-3.5" aria-label={m.leaderboard_descending()} />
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
    <Link to={ROUTES.challenge} params={{ id }} class={buttonVariants({ variant: "outline" })}>{m.result_enter()}</Link>
  </div>

  {#if mine.items[0]}
    <Card>
      <CardHeader>
        <CardTitle class="text-base">{m.leaderboard_your_position()}</CardTitle>
        <CardDescription>
          {m.leaderboard_position({
            rank: mine.items[0].rank,
            total: mine.rankedTotal,
            score: lowerIsBetter ? formatTime(Number(mine.items[0].totalScore)) : formatPoints(Number(mine.items[0].totalScore)),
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

    <div class="grid grid-cols-[3fr_2fr_2fr] items-end gap-2 sm:flex sm:flex-wrap sm:gap-3">
      <div class="space-y-1.5">
        <Label for="filter-gender">{m.gender_label()}</Label>
        <Select
          type="single"
          bind:value={() => gender, (value) => ((gender = value as typeof gender), (offset = 0))}
        >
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
      <div class="space-y-1.5">
        <Label for="filter-min-age">{m.leaderboard_age_from()}</Label>
        <Input
          id="filter-min-age"
          class="h-11 w-full text-base sm:w-24"
          inputmode="numeric"
          value={minAge}
          onchange={(event) => ((minAge = event.currentTarget.value.trim()), (offset = 0))}
        />
      </div>
      <div class="space-y-1.5">
        <Label for="filter-max-age">{m.leaderboard_age_to()}</Label>
        <Input
          id="filter-max-age"
          class="h-11 w-full text-base sm:w-24"
          inputmode="numeric"
          value={maxAge}
          onchange={(event) => ((maxAge = event.currentTarget.value.trim()), (offset = 0))}
        />
      </div>
    </div>

    {#await page}
      <Skeleton class="h-64 w-full" />
    {:then { items, total }}
      {#if total === 0}
        <p class="text-muted-foreground text-sm">
          {gender === "all" && !ageParam(minAge) && !ageParam(maxAge)
            ? m.leaderboard_first_to_submit()
            : m.leaderboard_nobody_matches()}
        </p>
      {:else}
        <Card class="py-0">
          <div class="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead class="w-10 text-right">#</TableHead>
                  <TableHead class="bg-card sticky left-0">
                    <button type="button" class="font-medium" onclick={() => toggleSort("name", "asc")}>
                      {m.leaderboard_participant()} {@render sortIndicator("name", "asc")}
                    </button>
                  </TableHead>
                  {#each config.exercises as exercise (exercise.key)}
                    <!-- Exercise names may wrap so the table fits without scrolling under the pinned total. -->
                    <TableHead class="hidden text-right whitespace-normal sm:table-cell">
                      <button
                        type="button"
                        class="font-medium"
                        onclick={() => toggleSort("exercise", exerciseDirection(exercise), exercise.key)}
                      >
                        {exercise.name}
                        {@render sortIndicator("exercise", exerciseDirection(exercise), exercise.key)}
                      </button>
                    </TableHead>
                  {/each}
                  <TableHead class="bg-card sticky right-0 border-l text-right">
                    <button type="button" class="font-medium" onclick={() => toggleSort("rank", "asc")}>
                      {lowerIsBetter ? m.leaderboard_time() : m.leaderboard_total()} {@render sortIndicator("rank", "asc")}
                    </button>
                  </TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {#each items as entry (entry.id)}
                  <TableRow class={entry.participantId === participant.id ? "bg-muted/50" : undefined}>
                    <TableCell class="text-muted-foreground text-right tabular-nums">{entry.rank}</TableCell>
                    <TableCell class="bg-card sticky left-0 font-medium max-sm:whitespace-normal max-sm:wrap-anywhere">
                      {entry.participantName}
                      {#if entry.participantId === participant.id}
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

                    <TableCell class="bg-card sticky right-0 border-l text-right font-semibold tabular-nums">
                      {lowerIsBetter ? formatTime(Number(entry.totalScore)) : formatNumber(Number(entry.totalScore))}
                      {#if entry.scores.passed === false}
                        <Badge variant="destructive">{m.score_failed()}</Badge>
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
            <Button variant="outline" disabled={offset === 0} onclick={() => (offset -= PAGE_SIZE)}>{m.common_previous()}</Button>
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
    {:catch error}
      <Alert variant="destructive">
        <AlertTitle>{m.load_results()}</AlertTitle>
        <AlertDescription>{describeError(error)}</AlertDescription>
      </Alert>
    {/await}
  </section>
{:catch error}
  <Alert variant="destructive">
    <AlertTitle>{m.load_leaderboard()}</AlertTitle>
    <AlertDescription>{describeError(error)}</AlertDescription>
  </Alert>
{/await}
