<script lang="ts" module>
  import { ParticipantGender } from "shared";

  export const GENDER_LABELS: Record<ParticipantGender, string> = {
    [ParticipantGender.Male]: "Male",
    [ParticipantGender.Female]: "Female",
    [ParticipantGender.Other]: "Other",
  };
</script>

<script lang="ts">
  import { Select, SelectContent, SelectItem, SelectTrigger } from "$lib/components/ui/select";

  type Props = {
    id: string;
    /** `null` when not given. Picking the selected option again clears it. */
    value: ParticipantGender | null;
  };

  let { id, value = $bindable() }: Props = $props();
</script>

<Select type="single" allowDeselect bind:value={() => value ?? "", (next) => (value = (next || null) as ParticipantGender | null)}>
  <!-- The height is set per size variant, so it has to be overridden the same way. -->
  <SelectTrigger {id} class="w-full text-base data-[size=default]:h-11">
    {#if value}
      {GENDER_LABELS[value]}
    {:else}
      <span class="text-muted-foreground">Select</span>
    {/if}
  </SelectTrigger>
  <SelectContent>
    {#each Object.entries(GENDER_LABELS) as [option, label] (option)}
      <SelectItem value={option} {label} />
    {/each}
  </SelectContent>
</Select>
