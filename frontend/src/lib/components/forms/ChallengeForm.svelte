<script lang="ts">
  import PencilIcon from "@lucide/svelte/icons/pencil";
  import PlusIcon from "@lucide/svelte/icons/plus";
  import { untrack } from "svelte";
  import { toast } from "svelte-sonner";
  import { parseTemplateConfig } from "shared";

  import { api, unwrap } from "$lib/api";
  import { Alert, AlertDescription, AlertTitle } from "$lib/components/ui/alert";
  import { Button } from "$lib/components/ui/button";
  import * as Dialog from "$lib/components/ui/dialog";
  import { Input } from "$lib/components/ui/input";
  import { Label } from "$lib/components/ui/label";
  import { Select, SelectContent, SelectItem, SelectTrigger } from "$lib/components/ui/select";
  import { Skeleton } from "$lib/components/ui/skeleton";
  import { lastDayOf, periodEnd, periodStart, toDateInput } from "$lib/dates";
  import { describeError } from "$lib/errors";
  import { m } from "$lib/paraglide/messages";

  type Challenge = { id: string; title: string; startDate: string; endDate: string };

  type Props = {
    /** The space a new challenge is created in. */
    spaceId: string;
    /** The challenge being edited; left out to create one. */
    challenge?: Challenge;
    oncancel: () => void;
    onsaved: (saved: Challenge) => void;
  };

  let { spaceId, challenge, oncancel, onsaved }: Props = $props();

  // What the form starts from. The dialog mounts it anew on each opening.
  const initial = untrack(() => ({
    title: challenge?.title ?? "",
    firstDay: challenge ? toDateInput(challenge.startDate) : "",
    lastDay: challenge ? lastDayOf(challenge.endDate) : "",
  }));

  let title = $state(initial.title);
  let firstDay = $state(initial.firstDay);
  let lastDay = $state(initial.lastDay);
  let templateId = $state("");
  let saving = $state(false);

  // The template is picked once: results already submitted were entered and scored against it.
  const templates = untrack(() =>
    challenge
      ? null
      : (async () => {
          const found = await unwrap(await api.templates.$get());
          return found.toSorted((a, b) => a.title.localeCompare(b.title, "lt"));
        })()
  );

  const exerciseNames = (config: unknown) =>
    parseTemplateConfig(config)
      .exercises.map((exercise) => exercise.name)
      .join(", ");

  const wrongOrder = $derived(firstDay !== "" && lastDay !== "" && lastDay < firstDay);
  const complete = $derived(
    title.trim() !== "" && firstDay !== "" && lastDay !== "" && !wrongOrder && (!!challenge || templateId !== "")
  );

  const submit = async (event: SubmitEvent) => {
    event.preventDefault();
    if (saving || !complete) return;
    saving = true;
    try {
      let saved: Challenge;
      if (challenge) {
        // Only the days that were changed are sent, so a period that does not start and end at
        // midnight here (set from another time zone) is not moved by saving a new title.
        const json = {
          title: title.trim(),
          ...(firstDay !== initial.firstDay && { startDate: periodStart(firstDay) }),
          ...(lastDay !== initial.lastDay && { endDate: periodEnd(lastDay) }),
        };
        saved = await unwrap(await api.challenges[":id"].$patch({ param: { id: challenge.id }, json }));
        toast.success(m.challenge_updated());
      } else {
        const json = { templateId, title: title.trim(), startDate: periodStart(firstDay), endDate: periodEnd(lastDay) };
        saved = await unwrap(await api.spaces[":id"].challenges.$post({ param: { id: spaceId }, json }));
        toast.success(m.challenge_created());
      }
      onsaved(saved);
    } catch (error) {
      toast.error(describeError(error, challenge ? m.challenge_update_failed() : m.challenge_create_failed()));
    } finally {
      saving = false;
    }
  };
</script>

<!-- `min-w-0`: the dialog is a grid, whose items otherwise grow to fit a long template title. -->
<form class="min-w-0 space-y-4" onsubmit={submit}>
  <div class="space-y-1.5">
    <Label for="challenge-title">{m.common_title()}</Label>
    <Input id="challenge-title" class="h-11 text-base" bind:value={title} required maxlength={255} autocomplete="off" />
  </div>

  {#if templates}
    <div class="space-y-1.5">
      <Label for="challenge-template">{m.challenge_template()}</Label>
      {#await templates}
        <Skeleton class="h-11 w-full" />
      {:then items}
        {#if items.length === 0}
          <p class="text-muted-foreground text-sm">{m.challenge_no_templates()}</p>
        {:else}
          {@const chosen = items.find((template) => template.id === templateId)}
          <Select type="single" bind:value={templateId}>
            <SelectTrigger id="challenge-template" class="w-full min-w-0 text-base data-[size=default]:h-11">
              {#if chosen}
                <span class="truncate">{chosen.title}</span>
              {:else}
                <span class="text-muted-foreground">{m.challenge_template_select()}</span>
              {/if}
            </SelectTrigger>
            <SelectContent class="max-w-[calc(100vw-2rem)]">
              {#each items as template (template.id)}
                <SelectItem value={template.id} label={template.title} class="*:whitespace-normal whitespace-normal" />
              {/each}
            </SelectContent>
          </Select>
          {#if chosen}
            <p class="text-muted-foreground text-xs">
              {m.challenge_template_exercises({ names: exerciseNames(chosen.config) })}
            </p>
          {/if}
        {/if}
      {:catch error}
        <Alert variant="destructive">
          <AlertTitle>{m.load_templates()}</AlertTitle>
          <AlertDescription>{describeError(error)}</AlertDescription>
        </Alert>
      {/await}
    </div>
  {/if}

  <div class="space-y-1.5">
    <div class="grid gap-4 sm:grid-cols-2">
      <div class="space-y-1.5">
        <Label for="challenge-first-day">{m.challenge_first_day()}</Label>
        <Input id="challenge-first-day" type="date" class="h-11 text-base" bind:value={firstDay} required />
      </div>
      <div class="space-y-1.5">
        <Label for="challenge-last-day">{m.challenge_last_day()}</Label>
        <Input
          id="challenge-last-day"
          type="date"
          class="h-11 text-base"
          bind:value={lastDay}
          min={firstDay || undefined}
          aria-invalid={wrongOrder || undefined}
          required
        />
      </div>
    </div>
    {#if wrongOrder}
      <p class="text-destructive text-xs" role="alert">{m.challenge_last_day_too_early()}</p>
    {:else}
      <p class="text-muted-foreground text-xs">{m.challenge_days_hint()}</p>
    {/if}
  </div>

  <Dialog.Footer>
    <Button type="button" variant="outline" onclick={oncancel}>{m.common_cancel()}</Button>
    <Button type="submit" disabled={saving || !complete}>
      {#if challenge}
        <PencilIcon />
        {saving ? m.common_saving() : m.common_save()}
      {:else}
        <PlusIcon />
        {saving ? m.common_creating() : m.common_create()}
      {/if}
    </Button>
  </Dialog.Footer>
</form>
