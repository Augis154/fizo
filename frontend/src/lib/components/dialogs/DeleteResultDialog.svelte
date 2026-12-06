<script lang="ts">
  import { m } from "$lib/paraglide/messages";
  import { formatDateTime } from "$lib/format";

  import { api } from "$lib/api";
  import DeleteDialog from "$lib/components/dialogs/DeleteDialog.svelte";

  type Props = {
    open: boolean;
    result: { id: string; participantName: string; createdAt: string } | null;
    ondeleted: () => void;
  };

  let { open = $bindable(), result, ondeleted }: Props = $props();
</script>

<DeleteDialog
  bind:open
  title={m.result_delete_title()}
  description={result
    ? m.result_delete_description({ name: result.participantName, date: formatDateTime(result.createdAt) })
    : ""}
  deleteLabel={m.result_delete()}
  deletedMessage={m.result_deleted()}
  failedMessage={m.result_delete_failed()}
  request={result ? () => api["challenge-results"][":id"].$delete({ param: { id: result.id } }) : null}
  {ondeleted}
/>
