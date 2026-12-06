<script lang="ts">
  import Trash2Icon from "@lucide/svelte/icons/trash-2";
  import type { Snippet } from "svelte";

  import { Button } from "$lib/components/ui/button";
  import * as Dialog from "$lib/components/ui/dialog";

  type Props = {
    open: boolean;
    title: string;
    description?: string;
    /** When given, shows a delete button below the form; it should open the delete confirmation. */
    ondelete?: () => void;
    deleteLabel?: string;
    children: Snippet;
  };

  let { open = $bindable(), title, description, ondelete, deleteLabel, children }: Props = $props();
</script>

<Dialog.Root bind:open>
  <Dialog.Content class="max-h-[90dvh] overflow-y-auto">
    <Dialog.Header>
      <Dialog.Title>{title}</Dialog.Title>
      {#if description}
        <Dialog.Description>{description}</Dialog.Description>
      {/if}
    </Dialog.Header>

    {@render children()}

    {#if ondelete}
      <div class="border-t pt-4">
        <Button
          type="button"
          variant="destructive"
          onclick={() => {
            open = false;
            ondelete();
          }}
        >
          <Trash2Icon />
          {deleteLabel}
        </Button>
      </div>
    {/if}
  </Dialog.Content>
</Dialog.Root>
