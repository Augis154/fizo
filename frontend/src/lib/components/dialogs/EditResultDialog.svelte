<script lang="ts">
  import { m } from "$lib/paraglide/messages";
  import type { ParticipantGender, RawMetrics, TemplateConfig } from "shared";

  import EditResultForm from "$lib/components/forms/EditResultForm.svelte";
  import RecordDialog from "$lib/components/dialogs/RecordDialog.svelte";

  type Props = {
    open: boolean;
    result: {
      id: string;
      participantName: string;
      participantAge: number | null;
      participantGender: ParticipantGender | null;
      rawMetrics: RawMetrics;
    } | null;
    config: TemplateConfig;
    /** The template changed after this result was scored, so it can only be deleted. */
    outdated?: boolean;
    onsaved: () => void;
    ondelete: () => void;
  };

  let { open = $bindable(), result, config, outdated = false, onsaved, ondelete }: Props = $props();
</script>

<RecordDialog
  bind:open
  title={m.result_edit()}
  description={outdated
    ? m.result_template_changed()
    : m.result_edit_description({ name: result?.participantName ?? "" })}
  {ondelete}
  deleteLabel={m.result_delete()}
>
  {#if result && !outdated}
    <!-- The content mounts on each opening, so the form always starts from the stored values. -->
    <EditResultForm
      {result}
      {config}
      oncancel={() => (open = false)}
      onsaved={() => {
        open = false;
        onsaved();
      }}
    />
  {/if}
</RecordDialog>
