<script lang="ts">
  import { m } from "$lib/paraglide/messages";
  import { describeError } from "$lib/errors";
  import { toast } from "svelte-sonner";

  import { api, unwrap } from "$lib/api";
  import GenderSelect from "$lib/components/GenderSelect.svelte";
  import { Button } from "$lib/components/ui/button";
  import { Card, CardContent, CardDescription, CardHeader } from "$lib/components/ui/card";
  import { Input } from "$lib/components/ui/input";
  import { Label } from "$lib/components/ui/label";
  import { session } from "$lib/session.svelte";

  const stored = session.participant!;

  let name = $state(stored.name);
  let age = $state<number | null>(stored.age);
  let gender = $state(stored.gender);
  let saving = $state(false);

  const save = async (event: SubmitEvent) => {
    event.preventDefault();
    if (saving) return;
    saving = true;
    try {
      const updated = await unwrap(await api.participants.me.$patch({ json: { name: name.trim(), age, gender } }));
      session.setParticipant({
        id: updated.id,
        spaceId: updated.spaceId,
        name: updated.name,
        age: updated.age,
        gender: updated.gender,
      });
      toast.success(m.details_saved());
      // Scores already stored keep their snapshot; only new results use the updated details.
    } catch (error) {
      toast.error(describeError(error, m.details_save_failed()));
    } finally {
      saving = false;
    }
  };

  const changed = $derived(name.trim() !== stored.name || age !== stored.age || gender !== stored.gender);
</script>

<div class="space-y-1">
  <h1 class="text-2xl font-semibold tracking-tight">{m.details_title()}</h1>
  <p class="text-muted-foreground text-sm">{m.details_subtitle()}</p>
</div>

<Card>
  <CardHeader>
    <CardDescription>
      {m.details_hint()}
    </CardDescription>
  </CardHeader>

  <CardContent>
    <form class="space-y-4" onsubmit={save}>
      <div class="grid gap-4 sm:grid-cols-3">
        <div class="space-y-1.5">
          <Label for="me-name">{m.common_name()}</Label>
          <Input id="me-name" class="h-11 text-base" bind:value={name} required maxlength={255} />
        </div>
        <div class="space-y-1.5">
          <Label for="me-age">{m.common_age()}</Label>
          <Input
            id="me-age"
            type="number"
            min="1"
            max="120"
            inputmode="numeric"
            class="h-11 text-base"
            bind:value={age}
          />
        </div>
        <div class="space-y-1.5">
          <Label for="me-gender">{m.gender_label()}</Label>
          <GenderSelect id="me-gender" bind:value={gender} />
        </div>
      </div>

      <Button type="submit" size="lg" class="h-11 w-full sm:w-auto" disabled={saving || !changed || name.trim() === ""}>
        {saving ? m.common_saving() : m.details_save()}
      </Button>
    </form>
  </CardContent>
</Card>
