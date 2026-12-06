<script lang="ts">
  import { m } from "$lib/paraglide/messages";
  import { describeError } from "$lib/errors";
  import Trash2Icon from "@lucide/svelte/icons/trash-2";
  import { toast } from "svelte-sonner";

  import { unwrap, type JsonResponse } from "$lib/api";
  import { Button } from "$lib/components/ui/button";
  import * as Dialog from "$lib/components/ui/dialog";

  type Props = {
    open: boolean;
    title: string;
    /** What goes with it; "It cannot be undone." is added. */
    description: string;
    deleteLabel: string;
    deletedMessage: string;
    failedMessage: string;
    /** Sends the delete request; null while there is nothing to delete. */
    request: (() => Promise<JsonResponse>) | null;
    ondeleted: () => void;
  };

  let {
    open = $bindable(),
    title,
    description,
    deleteLabel,
    deletedMessage,
    failedMessage,
    request,
    ondeleted,
  }: Props = $props();

  let deleting = $state(false);

  const remove = async () => {
    if (deleting || !request) return;
    deleting = true;
    try {
      const res = await request();
      // Success is an empty 204, so there is a body to unwrap only when it failed.
      if (!res.ok) await unwrap(res);
      toast.success(deletedMessage);
      open = false;
      ondeleted();
    } catch (error) {
      toast.error(describeError(error, failedMessage));
    } finally {
      deleting = false;
    }
  };
</script>

<Dialog.Root bind:open>
  <Dialog.Content>
    <Dialog.Header>
      <!-- Padded clear of the close button, and a long name may break. -->
      <Dialog.Title class="pr-8 wrap-anywhere">{title}</Dialog.Title>
      <Dialog.Description>
        {description}
        {m.common_cannot_be_undone()}
      </Dialog.Description>
    </Dialog.Header>
    <Dialog.Footer>
      <Button variant="outline" onclick={() => (open = false)}>{m.common_cancel()}</Button>
      <Button variant="destructive" disabled={deleting} onclick={remove}>
        <Trash2Icon />
        {deleting ? m.common_deleting() : deleteLabel}
      </Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
