<script lang="ts">
  import { m } from "$lib/paraglide/messages";
  import { describeError } from "$lib/errors";
  import { formatDateTime } from "$lib/format";
  import Trash2Icon from "@lucide/svelte/icons/trash-2";
  import { toast } from "svelte-sonner";

  import { api, unwrap } from "$lib/api";
  import { Button } from "$lib/components/ui/button";
  import * as Dialog from "$lib/components/ui/dialog";

  type Props = {
    open: boolean;
    result: { id: string; participantName: string; createdAt: string } | null;
    ondeleted: () => void;
  };

  let { open = $bindable(), result, ondeleted }: Props = $props();

  let deleting = $state(false);

  const remove = async () => {
    if (deleting || !result) return;
    deleting = true;
    try {
      const res = await api["challenge-results"][":id"].$delete({ param: { id: result.id } });
      // Success is an empty 204, so there is a body to unwrap only when it failed.
      if (!res.ok) await unwrap(res);
      toast.success(m.result_deleted());
      open = false;
      ondeleted();
    } catch (error) {
      toast.error(describeError(error, m.result_delete_failed()));
    } finally {
      deleting = false;
    }
  };
</script>

<Dialog.Root bind:open>
  <Dialog.Content>
    <Dialog.Header>
      <Dialog.Title>{m.result_delete_title()}</Dialog.Title>
      <Dialog.Description>
        {#if result}
          {m.result_delete_description({ name: result.participantName, date: formatDateTime(result.createdAt) })}
          {m.common_cannot_be_undone()}
        {/if}
      </Dialog.Description>
    </Dialog.Header>
    <Dialog.Footer>
      <Button variant="outline" onclick={() => (open = false)}>{m.common_cancel()}</Button>
      <Button variant="destructive" disabled={deleting} onclick={remove}>
        <Trash2Icon />
        {deleting ? m.common_deleting() : m.result_delete()}
      </Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
