<script lang="ts">
  import { toast } from "svelte-sonner";

  import { api, unwrap } from "$lib/api";
  import { Button } from "$lib/components/ui/button";
  import * as Dialog from "$lib/components/ui/dialog";

  type Props = {
    open: boolean;
    space: { id: string; title: string } | null;
    ondeleted: () => void;
  };

  let { open = $bindable(), space, ondeleted }: Props = $props();

  let deleting = $state(false);

  const remove = async () => {
    if (deleting || !space) return;
    deleting = true;
    try {
      const res = await api.spaces[":id"].$delete({ param: { id: space.id } });
      // Success is an empty 204, so there is a body to unwrap only when it failed.
      if (!res.ok) await unwrap(res);
      toast.success("Space deleted");
      open = false;
      ondeleted();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete the space");
    } finally {
      deleting = false;
    }
  };
</script>

<Dialog.Root bind:open>
  <Dialog.Content>
    <Dialog.Header>
      <Dialog.Title>Delete “{space?.title}”?</Dialog.Title>
      <Dialog.Description>
        This also deletes its challenges, participants and all their results. It cannot be undone.
      </Dialog.Description>
    </Dialog.Header>
    <Dialog.Footer>
      <Button variant="outline" onclick={() => (open = false)}>Cancel</Button>
      <Button variant="destructive" disabled={deleting} onclick={remove}>
        {deleting ? "Deleting…" : "Delete space"}
      </Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
