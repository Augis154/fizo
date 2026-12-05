<script lang="ts">
  import { m } from "$lib/paraglide/messages";
  import type { ParticipantGender, RawMetrics, TemplateConfig } from "shared";

  import EditResultForm from "$lib/components/EditResultForm.svelte";
  import * as Dialog from "$lib/components/ui/dialog";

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
    onsaved: () => void;
  };

  let { open = $bindable(), result, config, onsaved }: Props = $props();
</script>

<Dialog.Root bind:open>
  <Dialog.Content class="max-h-[90dvh] overflow-y-auto">
    <Dialog.Header>
      <Dialog.Title>{m.result_edit()}</Dialog.Title>
      <Dialog.Description>
        {m.result_edit_description({ name: result?.participantName ?? "" })}
      </Dialog.Description>
    </Dialog.Header>

    {#if result}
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
  </Dialog.Content>
</Dialog.Root>
