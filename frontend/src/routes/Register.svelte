<script lang="ts">
  import { m } from "$lib/paraglide/messages";
  import { describeError } from "$lib/errors";
  import Rich from "$lib/components/display/Rich.svelte";
  import { slot } from "$lib/rich";
  import { toast } from "svelte-sonner";

  import { api, signIn, unwrap } from "$lib/api";
  import Link from "$lib/components/layout/Link.svelte";
  import { Button } from "$lib/components/ui/button";
  import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "$lib/components/ui/card";
  import { Input } from "$lib/components/ui/input";
  import { Label } from "$lib/components/ui/label";
  import { goto, ROUTES } from "$lib/routes";

  let name = $state("");
  let email = $state("");
  let password = $state("");
  let submitting = $state(false);

  const submit = async (event: SubmitEvent) => {
    event.preventDefault();
    if (submitting) return;
    submitting = true;
    try {
      const { user, accessToken, refreshToken } = await unwrap(
        await api.auth.register.$post({ json: { name: name.trim(), email: email.trim(), password } })
      );
      signIn({ kind: "organizer", user, accessToken, refreshToken });
      toast.success(m.auth_account_created());
      goto(ROUTES.dashboard);
    } catch (error) {
      toast.error(describeError(error, m.auth_register_failed()));
    } finally {
      submitting = false;
    }
  };
</script>

{#snippet login()}<Link to={ROUTES.login} class="underline underline-offset-4">{m.nav_log_in()}</Link>{/snippet}

<Card class="mx-auto max-w-md">
  <CardHeader>
    <CardTitle>{m.auth_register_title()}</CardTitle>
    <CardDescription>{m.auth_register_description()}</CardDescription>
  </CardHeader>

  <CardContent class="space-y-4">
    <form class="space-y-4" onsubmit={submit}>
      <div class="space-y-1.5">
        <Label for="register-name">{m.common_name()}</Label>
        <Input
          id="register-name"
          class="h-11 text-base"
          bind:value={name}
          required
          maxlength={255}
          autocomplete="name"
        />
      </div>
      <div class="space-y-1.5">
        <Label for="register-email">{m.common_email()}</Label>
        <Input
          id="register-email"
          type="email"
          class="h-11 text-base"
          bind:value={email}
          required
          autocomplete="email"
        />
      </div>
      <div class="space-y-1.5">
        <Label for="register-password">{m.common_password()}</Label>
        <Input
          id="register-password"
          type="password"
          class="h-11 text-base"
          bind:value={password}
          required
          minlength={8}
          autocomplete="new-password"
        />
        <p class="text-muted-foreground text-xs">{m.auth_password_hint()}</p>
      </div>
      <Button type="submit" size="lg" class="h-11 w-full" disabled={submitting || name.trim() === ""}>
        {submitting ? m.auth_creating_account() : m.nav_register()}
      </Button>
    </form>

    <p class="text-muted-foreground text-center text-sm">
      <Rich text={m.auth_already_registered({ link: slot(0) })} parts={[login]} />
    </p>
  </CardContent>
</Card>
