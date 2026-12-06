<script lang="ts" generics="R extends Route">
  import ArrowLeftIcon from "@lucide/svelte/icons/arrow-left";
  import type { Snippet } from "svelte";

  import Link from "$lib/components/layout/Link.svelte";
  import { buttonVariants } from "$lib/components/ui/button";
  import type { ParamsOf, Route } from "$lib/routes";
  import { cn } from "$lib/utils";

  type Props = {
    to: R;
    params?: Record<ParamsOf<R>, string>;
    children: Snippet;
  };

  let { to, params, children }: Props = $props();
</script>

<!-- The negative margin cancels the button's padding and border, so the arrow lines up with the
     page title while the hover background keeps its breathing room. -->
<Link {to} {params} class={cn(buttonVariants({ variant: "ghost", size: "sm" }), "-ml-[13px]")}>
  <ArrowLeftIcon />
  {@render children()}
</Link>
