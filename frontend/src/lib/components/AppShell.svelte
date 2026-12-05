<script lang="ts">
  import DumbbellIcon from "@lucide/svelte/icons/dumbbell";
  import HistoryIcon from "@lucide/svelte/icons/history";
  import HouseIcon from "@lucide/svelte/icons/house";
  import LayoutDashboardIcon from "@lucide/svelte/icons/layout-dashboard";
  import LogInIcon from "@lucide/svelte/icons/log-in";
  import LogOutIcon from "@lucide/svelte/icons/log-out";
  import MenuIcon from "@lucide/svelte/icons/menu";
  import UserPlusIcon from "@lucide/svelte/icons/user-plus";
  import type { Snippet } from "svelte";

  import { signOut } from "$lib/api";
  import Link from "$lib/components/Link.svelte";
  import ThemeToggle from "$lib/components/ThemeToggle.svelte";
  import { Button, buttonVariants } from "$lib/components/ui/button";
  import * as DropdownMenu from "$lib/components/ui/dropdown-menu";
  import { Separator } from "$lib/components/ui/separator";
  import { goto, ROUTES } from "$lib/routes";
  import { session } from "$lib/session.svelte";

  let { children }: { children: Snippet } = $props();

  const participant = $derived(session.participant);
  const user = $derived(session.user);
  const name = $derived(participant?.name ?? user?.name);

  // One list for both the bar and the phone menu, so they cannot drift apart.
  const links = $derived(
    participant
      ? [
          { to: ROUTES.space, label: "Challenges", icon: DumbbellIcon },
          { to: ROUTES.myResults, label: "My results", icon: HistoryIcon },
        ]
      : user
        ? [{ to: ROUTES.dashboard, label: "Dashboard", icon: LayoutDashboardIcon }]
        : []
  );

  const leave = () => {
    // Clears the local session at once; revoking the token carries on in the background.
    void signOut();
    goto(ROUTES.home);
  };
</script>

<div class="bg-background text-foreground min-h-screen">
  <header class="bg-card/50 border-b">
    <div class="mx-auto flex max-w-3xl items-center gap-x-4 px-4 py-3">
      <Link to={ROUTES.home} class="font-semibold tracking-tight">Fizo</Link>

      <nav class="hidden items-center gap-1 text-sm sm:flex">
        {#each links as link (link.label)}
          <Link to={link.to} class={buttonVariants({ variant: "ghost", size: "sm" })}>
            <link.icon />
            {link.label}
          </Link>
        {/each}
      </nav>

      <div class="ml-auto flex items-center gap-1 text-sm">
        <div class="hidden items-center gap-1 sm:flex">
          {#if name}
            <span class="text-muted-foreground">{name}</span>
            <Button variant="ghost" size="sm" onclick={leave}>
              <LogOutIcon />
              {participant ? "Leave" : "Log out"}
            </Button>
          {:else}
            <Link to={ROUTES.login} class={buttonVariants({ variant: "ghost", size: "sm" })}>
              <LogInIcon />
              Log in
            </Link>
          {/if}
        </div>

        <ThemeToggle />

        <div class="sm:hidden">
          <DropdownMenu.Root>
            <DropdownMenu.Trigger>
              {#snippet child({ props })}
                <Button {...props} variant="ghost" size="icon" aria-label="Menu">
                  <MenuIcon class="size-5" />
                </Button>
              {/snippet}
            </DropdownMenu.Trigger>

            <DropdownMenu.Content align="end" class="min-w-52">
              {#if name}
                <DropdownMenu.Group>
                  <DropdownMenu.Label class="truncate">{name}</DropdownMenu.Label>
                </DropdownMenu.Group>
                {#each links as link (link.label)}
                  <DropdownMenu.Item class="py-2.5" onSelect={() => goto(link.to)}>
                    <link.icon />
                    {link.label}
                  </DropdownMenu.Item>
                {/each}
                <DropdownMenu.Separator />
                <DropdownMenu.Item class="py-2.5" onSelect={leave}>
                  <LogOutIcon />
                  {participant ? "Leave" : "Log out"}
                </DropdownMenu.Item>
              {:else}
                <DropdownMenu.Item class="py-2.5" onSelect={() => goto(ROUTES.home)}>
                  <HouseIcon />
                  Home
                </DropdownMenu.Item>
                <DropdownMenu.Item class="py-2.5" onSelect={() => goto(ROUTES.login)}>
                  <LogInIcon />
                  Log in
                </DropdownMenu.Item>
                <DropdownMenu.Item class="py-2.5" onSelect={() => goto(ROUTES.register)}>
                  <UserPlusIcon />
                  Register
                </DropdownMenu.Item>
              {/if}
            </DropdownMenu.Content>
          </DropdownMenu.Root>
        </div>
      </div>
    </div>
  </header>

  <main class="mx-auto max-w-3xl space-y-6 px-4 py-6">
    {@render children()}
  </main>

  <footer class="mx-auto max-w-3xl px-4 pb-8">
    <Separator class="mb-4" />
    <p class="text-muted-foreground text-xs">Fizo — sports space results</p>
  </footer>
</div>
