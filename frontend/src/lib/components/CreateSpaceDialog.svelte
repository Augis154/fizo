<script lang="ts">
  import PlusIcon from "@lucide/svelte/icons/plus";
  import { toast } from "svelte-sonner";

  import { api, unwrap } from "$lib/api";
  import { Button } from "$lib/components/ui/button";
  import * as Dialog from "$lib/components/ui/dialog";
  import { Input } from "$lib/components/ui/input";
  import { Label } from "$lib/components/ui/label";

  type Props = {
    open: boolean;
    oncreated: () => void;
  };

  let { open = $bindable(), oncreated }: Props = $props();

  // Typed over by the input, and cleared every time the dialog opens or closes.
  let title = $derived.by(() => {
    open;
    return "";
  });
  let saving = $state(false);

  const submit = async (event: SubmitEvent) => {
    event.preventDefault();
    if (saving) return;
    saving = true;
    try {
      await unwrap(await api.spaces.$post({ json: { title: title.trim() } }));
      toast.success("Space created");
      open = false;
      oncreated();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create the space");
    } finally {
      saving = false;
    }
  };
</script>

<Dialog.Root bind:open>
  <Dialog.Content>
    <Dialog.Header>
      <Dialog.Title>New space</Dialog.Title>
      <Dialog.Description>A join link for participants is generated for you.</Dialog.Description>
    </Dialog.Header>

    <form class="space-y-4" onsubmit={submit}>
      <div class="space-y-1.5">
        <Label for="space-title">Title</Label>
        <Input id="space-title" class="h-11 text-base" bind:value={title} required maxlength={255} autocomplete="off" />
      </div>
      <Dialog.Footer>
        <Button type="button" variant="outline" onclick={() => (open = false)}>Cancel</Button>
        <Button type="submit" disabled={saving || title.trim() === ""}>
          <PlusIcon />
        {saving ? "Creating…" : "Create"}
        </Button>
      </Dialog.Footer>
    </form>
  </Dialog.Content>
</Dialog.Root>
