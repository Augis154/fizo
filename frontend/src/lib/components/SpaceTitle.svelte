<script lang="ts">
  import { m } from "$lib/paraglide/messages";
  import { describeError } from "$lib/errors";
  import PencilIcon from "@lucide/svelte/icons/pencil";
  import { tick } from "svelte";
  import { toast } from "svelte-sonner";

  import { api, unwrap } from "$lib/api";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";

  type Props = {
    spaceId: string;
    /** The stored title, updated here once a rename succeeds. */
    title: string;
  };

  let { spaceId, title = $bindable() }: Props = $props();

  let editing = $state(false);
  let draft = $state("");
  let saving = $state(false);
  let input = $state<HTMLInputElement | null>(null);

  const edit = async () => {
    draft = title;
    editing = true;
    await tick();
    input?.select();
  };

  const save = async (event: SubmitEvent) => {
    event.preventDefault();
    const next = draft.trim();
    if (saving || next === "") return;
    if (next === title) {
      editing = false;
      return;
    }
    saving = true;
    try {
      const updated = await unwrap(await api.spaces[":id"].$patch({ param: { id: spaceId }, json: { title: next } }));
      title = updated.title;
      editing = false;
      toast.success(m.space_name_saved());
    } catch (error) {
      // Stays in edit mode, so what was typed is not lost.
      toast.error(describeError(error, m.space_name_save_failed()));
    } finally {
      saving = false;
    }
  };

  const onkeydown = (event: KeyboardEvent) => {
    if (event.key === "Escape" && !saving) editing = false;
  };
</script>

{#if editing}
  <form class="flex flex-wrap items-center gap-2" onsubmit={save}>
    <Input
      bind:ref={input}
      bind:value={draft}
      {onkeydown}
      aria-label={m.space_name()}
      class="h-10 min-w-0 flex-1 basis-full text-lg font-semibold sm:basis-60 md:text-lg"
      required
      maxlength={255}
      autocomplete="off"
    />
    <Button type="submit" size="sm" disabled={saving || draft.trim() === ""}>
      {saving ? m.common_saving() : m.common_save()}
    </Button>
    <Button type="button" variant="outline" size="sm" disabled={saving} onclick={() => (editing = false)}>
      {m.common_cancel()}
    </Button>
  </form>
{:else}
  <div class="flex items-center gap-1">
    <h1 class="text-2xl font-semibold tracking-tight break-words">{title}</h1>
    <Button variant="ghost" size="icon-sm" aria-label={m.space_edit_name()} onclick={edit}>
      <PencilIcon />
    </Button>
  </div>
{/if}
