<script lang="ts">
  import { m } from "$lib/paraglide/messages";
  import { describeError, RequestError } from "$lib/errors";
  import { ParticipantGender } from "shared";
  import { toast } from "svelte-sonner";

  import { api, signIn, unwrap } from "$lib/api";
  import GenderSelect from "$lib/components/GenderSelect.svelte";
  import { Alert, AlertDescription, AlertTitle } from "$lib/components/ui/alert";
  import { Button } from "$lib/components/ui/button";
  import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "$lib/components/ui/card";
  import { Input } from "$lib/components/ui/input";
  import { Label } from "$lib/components/ui/label";
  import { Skeleton } from "$lib/components/ui/skeleton";
  import { goto, ROUTES } from "$lib/routes";

  let { shortId }: { shortId: string } = $props();

  let name = $state("");
  let age = $state<number | null>(null);
  let gender = $state<ParticipantGender | null>(null);
  let submitting = $state(false);

  const space = $derived((async () => unwrap(await api.spaces.join[":shortId"].$get({ param: { shortId } })))());

  const join = async (event: SubmitEvent) => {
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
      goto(ROUTES.space);
    } catch (error) {
      toast.error(describeError(error, m.join_failed()));
    } finally {
      submitting = false;
    }
  };
</script>

{#await space}
  <Skeleton class="h-48 w-full" />
{:then found}
  <Card>
    <CardHeader>
      <CardTitle>{found.title}</CardTitle>
      <CardDescription>
        {m.join_intro()}
      </CardDescription>
    </CardHeader>

    <CardContent>
      <form class="space-y-4" onsubmit={join}>
        <div class="space-y-1.5">
          <Label for="join-name">{m.common_name()}</Label>
          <Input id="join-name" class="h-11 text-base" bind:value={name} required maxlength={255} autocomplete="name" />
          <p class="text-muted-foreground text-xs">
            {m.join_name_hint()}
          </p>
        </div>

        <div class="grid gap-4 sm:grid-cols-2">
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
            />
          </div>

          <div class="space-y-1.5">
            <Label for="join-gender">{m.gender_label()}</Label>
            <GenderSelect id="join-gender" bind:value={gender} />
          </div>
        </div>

        <p class="text-muted-foreground text-xs">
          {m.join_optional_hint()}
        </p>

        <Button type="submit" size="lg" class="h-11 w-full sm:w-auto" disabled={submitting || name.trim() === ""}>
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
    {:else}
      <AlertTitle>{m.load_space()}</AlertTitle>
      <AlertDescription>{describeError(error)}</AlertDescription>
    {/if}
  </Alert>
{/await}
