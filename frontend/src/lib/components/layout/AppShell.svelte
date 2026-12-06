<script lang="ts">
  import { m } from "$lib/paraglide/messages";
  import LanguageToggle from "$lib/components/layout/LanguageToggle.svelte";
  import DumbbellIcon from "@lucide/svelte/icons/dumbbell";
  import HistoryIcon from "@lucide/svelte/icons/history";
  import UserIcon from "@lucide/svelte/icons/user";
  import LayoutDashboardIcon from "@lucide/svelte/icons/layout-dashboard";
  import LogInIcon from "@lucide/svelte/icons/log-in";
  import LogOutIcon from "@lucide/svelte/icons/log-out";
  import MenuIcon from "@lucide/svelte/icons/menu";
  import UserPlusIcon from "@lucide/svelte/icons/user-plus";
  import type { Snippet } from "svelte";

  import { signOut } from "$lib/api";
  import Link from "$lib/components/layout/Link.svelte";
  import ThemeToggle from "$lib/components/layout/ThemeToggle.svelte";
  import { Button, buttonVariants } from "$lib/components/ui/button";
  import * as DropdownMenu from "$lib/components/ui/dropdown-menu";
  import { goto, ROUTES } from "$lib/routes";
  import { session } from "$lib/session.svelte";
  import { cn } from "$lib/utils";

  let { children }: { children: Snippet } = $props();

  const participant = $derived(session.participant);
  const user = $derived(session.user);
  const name = $derived(participant?.name ?? user?.name);

  // One list for both the bar and the phone menu, so they cannot drift apart.
  const links = $derived(
    participant
      ? [
          { to: ROUTES.space, label: m.nav_challenges(), icon: DumbbellIcon },
          { to: ROUTES.myResults, label: m.nav_my_results(), icon: HistoryIcon },
          { to: ROUTES.myDetails, label: m.nav_my_details(), icon: UserIcon },
        ]
      : user
        ? [{ to: ROUTES.dashboard, label: m.nav_dashboard(), icon: LayoutDashboardIcon }]
        : [
            { to: ROUTES.login, label: m.nav_log_in(), icon: LogInIcon },
            { to: ROUTES.register, label: m.nav_register(), icon: UserPlusIcon },
          ]
  );

  const leave = () => {
    // Clears the local session at once; revoking the token carries on in the background.
    void signOut();
    goto(ROUTES.home);
  };
</script>

{#snippet barLinks()}
  {#each links as link (link.label)}
    <Link to={link.to} class={cn(buttonVariants({ variant: "ghost", size: "sm" }))}>
      <link.icon />
      {link.label}
    </Link>
  {/each}
{/snippet}

<div class="bg-background text-foreground flex min-h-dvh flex-col">
  <header class="bg-card/50 border-b">
    <div class="mx-auto flex max-w-3xl items-center gap-x-4 px-4 py-3">
      <Link to={ROUTES.home} class="font-semibold tracking-tight">Fizo</Link>

      <nav class="hidden items-center gap-1 text-sm sm:flex">
        {#if name}
          {@render barLinks()}
        {/if}
      </nav>

      <div class="ml-auto flex items-center gap-1 text-sm">
        <div class="hidden items-center gap-1 sm:flex">
          {#if name}
            <span class="text-muted-foreground max-w-32 truncate" title={name}>{name}</span>
            <Button variant="ghost" size="sm" onclick={leave}>
              <LogOutIcon />
              {participant ? m.nav_leave() : m.nav_log_out()}
            </Button>
          {:else}
            <!-- Signed out, the same links sit on the right. -->
            {@render barLinks()}
          {/if}
        </div>

        <LanguageToggle />
        <ThemeToggle />

        <div class="sm:hidden">
          <DropdownMenu.Root>
            <DropdownMenu.Trigger>
              {#snippet child({ props })}
                <Button {...props} variant="ghost" size="icon" aria-label={m.nav_menu()}>
                  <MenuIcon class="size-5" />
                </Button>
              {/snippet}
            </DropdownMenu.Trigger>

            <DropdownMenu.Content align="end" class="min-w-52">
              {#if name}
                <DropdownMenu.Group>
                  <DropdownMenu.Label class="truncate">{name}</DropdownMenu.Label>
                </DropdownMenu.Group>
              {/if}
              {#each links as link (link.label)}
                <DropdownMenu.Item class="py-2.5" onSelect={() => goto(link.to)}>
                  <link.icon />
                  {link.label}
                </DropdownMenu.Item>
              {/each}
              {#if name}
                <DropdownMenu.Separator />
                <DropdownMenu.Item class="py-2.5" onSelect={leave}>
                  <LogOutIcon />
                  {participant ? m.nav_leave() : m.nav_log_out()}
                </DropdownMenu.Item>
              {/if}
            </DropdownMenu.Content>
          </DropdownMenu.Root>
        </div>
      </div>
    </div>
  </header>

  <!-- A page with a `fill-height` child lets it take the remaining screen height, so a bar can sit at the bottom without extra scrolling. -->
  <main
    class="mx-auto w-full max-w-3xl flex-1 space-y-6 px-4 py-6 [&:has(.fill-height)]:flex [&:has(.fill-height)]:flex-col [&:has(.fill-height)>a]:self-start"
  >
    {@render children()}
  </main>
</div>
