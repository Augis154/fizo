<script lang="ts">
  import type { ComponentProps } from "svelte";

  import ChallengeForm from "$lib/components/ChallengeForm.svelte";
  import * as Dialog from "$lib/components/ui/dialog";
  import { m } from "$lib/paraglide/messages";

  type FormProps = ComponentProps<typeof ChallengeForm>;

  type Props = Pick<FormProps, "spaceId" | "challenge" | "onsaved"> & { open: boolean };

  let { open = $bindable(), spaceId, challenge, onsaved }: Props = $props();
</script>

<Dialog.Root bind:open>
  <Dialog.Content class="max-h-[90dvh] overflow-y-auto">
    <Dialog.Header>
      <Dialog.Title>{challenge ? m.challenge_edit() : m.challenge_new()}</Dialog.Title>
      <Dialog.Description>
        {challenge ? m.challenge_edit_description() : m.challenge_new_description()}
      </Dialog.Description>
    </Dialog.Header>

    <ChallengeForm
      {spaceId}
      {challenge}
      oncancel={() => (open = false)}
      onsaved={(saved) => {
        open = false;
        onsaved(saved);
      }}
    />
  </Dialog.Content>
</Dialog.Root>
