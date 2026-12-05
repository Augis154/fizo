<script lang="ts">
  import LanguagesIcon from "@lucide/svelte/icons/languages";

  import { Button } from "$lib/components/ui/button";
  import * as DropdownMenu from "$lib/components/ui/dropdown-menu";
  import { m } from "$lib/paraglide/messages";
  import { getLocale, locales, setLocale, type Locale } from "$lib/paraglide/runtime";

  // Each language is named in itself, so it can be found by someone who cannot read the current one.
  const LANGUAGE_NAMES: Record<Locale, string> = { en: "English", lt: "Lietuvių" };
</script>

<DropdownMenu.Root>
  <DropdownMenu.Trigger>
    {#snippet child({ props })}
      <Button {...props} variant="ghost" size="icon" aria-label={m.language_change()}>
        <LanguagesIcon class="size-4" />
      </Button>
    {/snippet}
  </DropdownMenu.Trigger>

  <DropdownMenu.Content align="end" class="min-w-36">
    <!-- Choosing is remembered, and reloads the page so every message is rendered again. -->
    <DropdownMenu.RadioGroup value={getLocale()} onValueChange={(value) => setLocale(value as Locale)}>
      {#each locales as locale (locale)}
        <DropdownMenu.RadioItem value={locale}>
          <span lang={locale}>{LANGUAGE_NAMES[locale]}</span>
        </DropdownMenu.RadioItem>
      {/each}
    </DropdownMenu.RadioGroup>
  </DropdownMenu.Content>
</DropdownMenu.Root>
