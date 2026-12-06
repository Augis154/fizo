<script lang="ts">
  import { m } from "$lib/paraglide/messages";
  import { describeError } from "$lib/errors";
  import { parseTemplateConfig } from "shared";

  import { api, unwrap } from "$lib/api";
  import { challengeStatus, formatChallengePeriod } from "$lib/challenge-status";
  import BackLink from "$lib/components/BackLink.svelte";
  import ResultForm from "$lib/components/ResultForm.svelte";
  import { Alert, AlertDescription, AlertTitle } from "$lib/components/ui/alert";
  import { Skeleton } from "$lib/components/ui/skeleton";
  import Link from "$lib/components/Link.svelte";
  import { buttonVariants } from "$lib/components/ui/button";
  import { goto, ROUTES } from "$lib/routes";
  import { session } from "$lib/session.svelte";

  let { id }: { id: string } = $props();

  const participant = session.participant!;

  const data = (async () => {
    const [challenge, template] = await Promise.all([
      api.challenges[":id"].$get({ param: { id } }).then(unwrap),
      api.challenges[":id"].template.$get({ param: { id } }).then(unwrap),
    ]);
    return { challenge, template, config: parseTemplateConfig(template.config) };
  })();
</script>

<BackLink to={ROUTES.challenge} params={{ id }}>{m.challenge_back()}</BackLink>

{#await data}
  <Skeleton class="h-10 w-64" />
  <Skeleton class="h-64 w-full" />
{:then { challenge, template, config }}
  <div class="space-y-1">
    <h1 class="text-2xl font-semibold tracking-tight">{challenge.title}</h1>
    <p class="text-muted-foreground text-sm">
      {template.title} · {formatChallengePeriod(challenge)}
    </p>
  </div>

  <div class="flex flex-wrap gap-2">
    <Link to={ROUTES.challengeResults} params={{ id }} class={buttonVariants({ variant: "outline" })}>
      {m.challenge_your_attempts()}
    </Link>
  </div>

  {@const status = challengeStatus(challenge)}
  {#if status === "active"}
    <ResultForm challengeId={id} {config} {participant} onsubmitted={() => goto(ROUTES.challengeResults, { id })} />
  {:else}
    <Alert>
      <AlertTitle>{status === "upcoming" ? m.challenge_upcoming_title() : m.challenge_finished_title()}</AlertTitle>
      <AlertDescription>{m.challenge_closed_text()}</AlertDescription>
    </Alert>
  {/if}
{:catch error}
  <Alert variant="destructive">
    <AlertTitle>{m.load_challenge()}</AlertTitle>
    <AlertDescription>{describeError(error)}</AlertDescription>
  </Alert>
{/await}
