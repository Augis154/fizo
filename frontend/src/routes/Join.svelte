<script lang="ts">
  import { m } from "$lib/paraglide/messages";
  import { describeError, RequestError } from "$lib/errors";
  import { ParticipantGender } from "shared";
  import { toast } from "svelte-sonner";

  import { api, signIn, unwrap } from "$lib/api";
  import GenderSelect from "$lib/components/forms/GenderSelect.svelte";
  import { Alert, AlertDescription, AlertTitle } from "$lib/components/ui/alert";
  import { Button } from "$lib/components/ui/button";
  import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "$lib/components/ui/card";
  import { Input } from "$lib/components/ui/input";
  import { Label } from "$lib/components/ui/label";
  import { Skeleton } from "$lib/components/ui/skeleton";
  import { goto, ROUTES } from "$lib/routes";

  /** `challenge` is set when the link leads to one challenge: its short code. */
  let { shortId, challenge }: { shortId: string; challenge?: string } = $props();

  let name = $state("");
  let age = $state<number | null>(null);
  let gender = $state<ParticipantGender | null>(null);
  let submitting = $state(false);

  const target = $derived(
    (async () => {
      if (!challenge) {
        const space = await unwrap(await api.spaces.join[":shortId"].$get({ param: { shortId } }));
        return { title: space.title, requiresAge: true, requiresGender: true, forChallenge: false as const };
      }
      const found = await unwrap(
        await api.spaces.join[":shortId"].challenges[":challenge"].$get({ param: { shortId, challenge } })
      );
      // Nothing can be submitted to a finished challenge, so there is nothing to score and no details to ask for.
      const scored = found.status !== "finished";
      return {
        title: found.challengeTitle,
        spaceTitle: found.spaceTitle,
        challengeId: found.challengeId,
        status: found.status,
        requiresAge: scored && found.requiresAge,
        requiresGender: scored && found.requiresGender,
        forChallenge: true as const,
      };
    })()
  );

  /** Result entry while the challenge is open; otherwise its page, which says why there is nothing to enter. */
  const destination = (found: Awaited<typeof target>) => {
    if (!found.forChallenge) return () => goto(ROUTES.space);
    return found.status === "active"
      ? () => goto(ROUTES.submitResult, { id: found.challengeId })
      : () => goto(ROUTES.challenge, { id: found.challengeId });
  };

  const join = async (event: SubmitEvent, found: Awaited<typeof target>) => {
    event.preventDefault();
    if (submitting) return;
    submitting = true;
    try {
      const res = await unwrap(
        await api.spaces.join[":shortId"].$post({
          param: { shortId },
          json: { name: name.trim(), age: age ?? undefined, gender: gender ?? undefined },
        })
      );
      signIn({
        kind: "participant",
        accessToken: res.accessToken,
        refreshToken: res.refreshToken,
        participant: {
          id: res.participant.id,
          spaceId: res.participant.spaceId,
          name: res.participant.name,
          age: res.participant.age,
          gender: res.participant.gender,
        },
      });
      // The API matches on name, so an existing name hands back that participant and their results.
      toast.success(res.rejoined ? m.auth_welcome_back({ name: res.participant.name }) : m.join_success());
      destination(found)();
    } catch (error) {
      toast.error(describeError(error, m.join_failed()));
    } finally {
      submitting = false;
    }
  };
</script>

{#await target}
  <Skeleton class="h-48 w-full" />
{:then found}
  <Card>
    <CardHeader>
      <CardTitle>{found.title}</CardTitle>
      <CardDescription>
        {#if !found.forChallenge}
          {m.join_intro()}
        {:else if found.status === "upcoming"}
          {m.join_challenge_upcoming_intro({ space: found.spaceTitle })}
        {:else if found.status === "finished"}
          {m.join_challenge_finished_intro({ space: found.spaceTitle })}
        {:else}
          {m.join_challenge_intro({ space: found.spaceTitle })}
        {/if}
      </CardDescription>
    </CardHeader>

    <CardContent>
      <form class="space-y-4" onsubmit={(event) => join(event, found)}>
        <div class="space-y-1.5">
          <Label for="join-name">{m.common_name()}</Label>
          <Input id="join-name" class="h-11 text-base" bind:value={name} required maxlength={255} autocomplete="name" />
          <p class="text-muted-foreground text-xs">
            {m.join_name_hint()}
          </p>
        </div>

        {#if found.requiresAge || found.requiresGender}
          <div class="grid gap-4 sm:grid-cols-2">
            {#if found.requiresAge}
              <div class="space-y-1.5">
                <Label for="join-age">{m.common_age()}</Label>
                <Input
                  id="join-age"
                  type="number"
                  min="1"
                  max="120"
                  inputmode="numeric"
                  class="h-11 text-base"
                  bind:value={age}
                  required={found.forChallenge}
                />
              </div>
            {/if}

            {#if found.requiresGender}
              <div class="space-y-1.5">
                <Label for="join-gender">{m.gender_label()}</Label>
                <GenderSelect id="join-gender" bind:value={gender} />
              </div>
            {/if}
          </div>

          <p class="text-muted-foreground text-xs">
            {found.forChallenge ? m.join_challenge_details_hint() : m.join_optional_hint()}
          </p>
        {/if}

        <Button
          type="submit"
          size="lg"
          class="h-11 w-full sm:w-auto"
          disabled={submitting ||
            name.trim() === "" ||
            (found.forChallenge && ((found.requiresAge && age === null) || (found.requiresGender && gender === null)))}
        >
          {submitting ? m.join_joining() : m.common_continue()}
        </Button>
      </form>
    </CardContent>
  </Card>
{:catch error}
  <Alert variant="destructive">
    <!-- A wrong link is the likely failure, and worth saying plainly. -->
    {#if error instanceof RequestError && error.code === "space_not_found"}
      <AlertTitle>{m.join_space_not_found_title()}</AlertTitle>
      <AlertDescription>{m.join_space_not_found_text()}</AlertDescription>
    {:else if error instanceof RequestError && error.code === "challenge_not_found"}
      <AlertTitle>{m.join_challenge_not_found_title()}</AlertTitle>
      <AlertDescription>{m.join_challenge_not_found_text()}</AlertDescription>
    {:else}
      <AlertTitle>{m.load_space()}</AlertTitle>
      <AlertDescription>{describeError(error)}</AlertDescription>
    {/if}
  </Alert>
{/await}
