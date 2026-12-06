<script lang="ts">
  import { m } from "$lib/paraglide/messages";

  import { api } from "$lib/api";
  import DeleteDialog from "$lib/components/dialogs/DeleteDialog.svelte";

  type Props = {
    open: boolean;
    space: { id: string; title: string } | null;
    ondeleted: () => void;
  };

  let { open = $bindable(), space, ondeleted }: Props = $props();
</script>

<DeleteDialog
  bind:open
  title={m.space_delete_title({ title: space?.title ?? "" })}
  description={m.space_delete_description()}
  deleteLabel={m.space_delete()}
  deletedMessage={m.space_deleted()}
  failedMessage={m.space_delete_failed()}
  request={space ? () => api.spaces[":id"].$delete({ param: { id: space.id } }) : null}
  {ondeleted}
/>
