<script lang="ts">
  import type { ComponentProps } from "svelte";

  import ChallengeForm from "$lib/components/forms/ChallengeForm.svelte";
  import RecordDialog from "$lib/components/dialogs/RecordDialog.svelte";
  import { m } from "$lib/paraglide/messages";

  type FormProps = ComponentProps<typeof ChallengeForm>;

  type Props = Pick<FormProps, "spaceId" | "challenge" | "onsaved"> & {
    open: boolean;
    /** Shows a delete button when editing. */
    ondelete?: () => void;
  };

  let { open = $bindable(), spaceId, challenge, onsaved, ondelete }: Props = $props();
</script>

<RecordDialog
  bind:open
  title={challenge ? m.common_edit() : m.challenge_new()}
  ondelete={challenge ? ondelete : undefined}
  deleteLabel={m.challenge_delete()}
>
  <ChallengeForm
    {spaceId}
    {challenge}
    oncancel={() => (open = false)}
    onsaved={(saved) => {
      open = false;
      onsaved(saved);
    }}
  />
</RecordDialog>
