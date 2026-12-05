<script lang="ts">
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
      toast.success("Result deleted");
      open = false;
      ondeleted();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete the result");
    } finally {
      deleting = false;
    }
  };
</script>

<Dialog.Root bind:open>
  <Dialog.Content>
    <Dialog.Header>
      <Dialog.Title>Delete this result?</Dialog.Title>
      <Dialog.Description>
        {#if result}
          Submitted by {result.participantName} on {new Date(result.createdAt).toLocaleString()}. Its measurements and score are removed from the leaderboard. It cannot be undone.
        {/if}
      </Dialog.Description>
    </Dialog.Header>
    <Dialog.Footer>
      <Button variant="outline" onclick={() => (open = false)}>Cancel</Button>
      <Button variant="destructive" disabled={deleting} onclick={remove}>
        <Trash2Icon />
        {deleting ? "Deleting…" : "Delete result"}
      </Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
