<script lang="ts">
  import { m } from "$lib/paraglide/messages";

  import { api } from "$lib/api";
  import DeleteDialog from "$lib/components/dialogs/DeleteDialog.svelte";

  type Props = {
    open: boolean;
    challenge: { id: string; title: string } | null;
    ondeleted: () => void;
  };

  let { open = $bindable(), challenge, ondeleted }: Props = $props();
</script>

<DeleteDialog
  bind:open
  title={m.challenge_delete_title({ title: challenge?.title ?? "" })}
  description={m.challenge_delete_description()}
  deleteLabel={m.challenge_delete()}
  deletedMessage={m.challenge_deleted()}
  failedMessage={m.challenge_delete_failed()}
  request={challenge ? () => api.challenges[":id"].$delete({ param: { id: challenge.id } }) : null}
  {ondeleted}
/>
