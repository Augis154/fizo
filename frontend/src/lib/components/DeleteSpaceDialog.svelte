<script lang="ts">
  import { m } from "$lib/paraglide/messages";
  import { describeError } from "$lib/errors";
  import Trash2Icon from "@lucide/svelte/icons/trash-2";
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
      toast.success(m.space_deleted());
      open = false;
      ondeleted();
    } catch (error) {
      toast.error(describeError(error, m.space_delete_failed()));
    } finally {
      deleting = false;
    }
  };
</script>

<Dialog.Root bind:open>
  <Dialog.Content>
    <Dialog.Header>
      <!-- Padded clear of the close button, and a long name may break. -->
      <Dialog.Title class="pr-8 wrap-anywhere">{m.space_delete_title({ title: space?.title ?? "" })}</Dialog.Title>
      <Dialog.Description>
        {m.space_delete_description()}
        {m.common_cannot_be_undone()}
      </Dialog.Description>
    </Dialog.Header>
    <Dialog.Footer>
      <Button variant="outline" onclick={() => (open = false)}>{m.common_cancel()}</Button>
      <Button variant="destructive" disabled={deleting} onclick={remove}>
        <Trash2Icon />
        {deleting ? m.common_deleting() : m.space_delete()}
      </Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
