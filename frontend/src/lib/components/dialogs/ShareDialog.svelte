<script lang="ts">
  import CopyIcon from "@lucide/svelte/icons/copy";

  import { copyLink } from "$lib/copy";
  import { Button } from "$lib/components/ui/button";
  import * as Dialog from "$lib/components/ui/dialog";
  import { m } from "$lib/paraglide/messages";

  type Props = { open: boolean; title: string; link: string };

  let { open = $bindable(), title, link }: Props = $props();
</script>

<Dialog.Root bind:open>
  <Dialog.Content>
    <Dialog.Header>
      <Dialog.Title>{title}</Dialog.Title>
    </Dialog.Header>
    <div class="flex flex-col gap-2 sm:flex-row sm:items-center">
      <code class="bg-muted block min-w-0 flex-1 rounded-md px-2 py-1.5 text-sm break-all select-all">{link}</code>
      <Button variant="outline" onclick={() => copyLink(link)}>
        <CopyIcon />
        {m.common_copy()}
      </Button>
    </div>
  </Dialog.Content>
</Dialog.Root>
