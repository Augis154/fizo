<script lang="ts">
  import type { Snippet } from "svelte";

  type Props = {
    /** A message whose parameters were given `slot(0)`, `slot(1)`, … from `$lib/rich`. */
    text: string;
    parts: Snippet[];
  };

  let { text, parts }: Props = $props();

  // Splitting on a capturing group leaves the slot numbers at the odd positions.
  const pieces = $derived(text.split(/\u0001(\d+)\u0001/));
</script>

<!-- Kept on one line, as any space here would show up inside the sentence. -->
{#each pieces as piece, index (index)}{#if index % 2}{@render parts[Number(piece)]()}{:else}{piece}{/if}{/each}
