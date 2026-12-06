<script lang="ts">
  import { m } from "$lib/paraglide/messages";
  import { describeError } from "$lib/errors";
  import PencilIcon from "@lucide/svelte/icons/pencil";
  import PlusIcon from "@lucide/svelte/icons/plus";
  import { toast } from "svelte-sonner";

  import { api, unwrap } from "$lib/api";
  import { Button } from "$lib/components/ui/button";
  import RecordDialog from "$lib/components/dialogs/RecordDialog.svelte";
  import * as Dialog from "$lib/components/ui/dialog";
  import { Input } from "$lib/components/ui/input";
  import { Label } from "$lib/components/ui/label";

  type Props = {
    open: boolean;
    /** The space being edited; left out to create one. */
    space?: { id: string; title: string };
    onsaved: (title: string) => void;
    /** Shows a delete button when editing. */
    ondelete?: () => void;
  };

  let { open = $bindable(), space, onsaved, ondelete }: Props = $props();

  let draft = $state("");
  let saving = $state(false);

  // Start from the stored title (or empty) each time the dialog opens.
  $effect(() => {
    if (open) draft = space?.title ?? "";
  });

  const save = async (event: SubmitEvent) => {
    event.preventDefault();
    const next = draft.trim();
    if (saving || next === "") return;
    if (space && next === space.title) {
      open = false;
      return;
    }
    saving = true;
    try {
      const saved = await unwrap(
        space
          ? await api.spaces[":id"].$patch({ param: { id: space.id }, json: { title: next } })
          : await api.spaces.$post({ json: { title: next } })
      );
      toast.success(space ? m.space_name_saved() : m.space_created());
      open = false;
      onsaved(saved.title);
    } catch (error) {
      toast.error(describeError(error, space ? m.space_name_save_failed() : m.space_create_failed()));
    } finally {
      saving = false;
    }
  };
</script>

<RecordDialog
  bind:open
  title={space ? m.common_edit() : m.dashboard_new_space()}
  ondelete={space ? ondelete : undefined}
  deleteLabel={m.space_delete()}
>
  <form class="min-w-0 space-y-4" onsubmit={save}>
    <div class="space-y-1.5">
      <Label for="space-title">{m.common_title()}</Label>
      <Input id="space-title" class="h-11 text-base" bind:value={draft} required maxlength={255} autocomplete="off" />
    </div>
    <Dialog.Footer>
      <Button type="button" variant="outline" disabled={saving} onclick={() => (open = false)}>
        {m.common_cancel()}
      </Button>
      <Button type="submit" disabled={saving || draft.trim() === ""}>
        {#if space}
          <PencilIcon />
          {saving ? m.common_saving() : m.common_save()}
        {:else}
          <PlusIcon />
          {saving ? m.common_creating() : m.common_create()}
        {/if}
      </Button>
    </Dialog.Footer>
  </form>
</RecordDialog>
