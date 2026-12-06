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

  let email = $state("");
  let password = $state("");
  let submitting = $state(false);

  const submit = async (event: SubmitEvent) => {
    event.preventDefault();
    if (submitting) return;
    submitting = true;
    try {
      const { user, accessToken, refreshToken } = await unwrap(
        await api.auth.login.$post({ json: { email: email.trim(), password } })
      );
      signIn({ kind: "organizer", user, accessToken, refreshToken });
      toast.success(m.auth_welcome_back({ name: user.name }));
      goto(ROUTES.dashboard);
    } catch (error) {
      toast.error(describeError(error, m.auth_login_failed()));
    } finally {
      submitting = false;
    }
  };
</script>

{#snippet register()}<Link to={ROUTES.register} class="underline underline-offset-4">{m.nav_register()}</Link>{/snippet}

<Card class="mx-auto max-w-md">
  <CardHeader>
    <CardTitle>{m.auth_login_title()}</CardTitle>
    <CardDescription>{m.auth_login_description()}</CardDescription>
  </CardHeader>

  <CardContent class="space-y-4">
    <form class="space-y-4" onsubmit={submit}>
      <div class="space-y-1.5">
        <Label for="login-email">{m.common_email()}</Label>
        <Input id="login-email" type="email" class="h-11 text-base" bind:value={email} required autocomplete="email" />
      </div>
      <div class="space-y-1.5">
        <Label for="login-password">{m.common_password()}</Label>
        <Input
          id="login-password"
          type="password"
          class="h-11 text-base"
          bind:value={password}
          required
          minlength={8}
          autocomplete="current-password"
        />
      </div>
      <Button type="submit" size="lg" class="h-11 w-full" disabled={submitting}>
        {submitting ? m.auth_logging_in() : m.nav_log_in()}
      </Button>
    </form>

    <p class="text-muted-foreground text-center text-sm">
      <Rich text={m.auth_login_no_account({ link: slot(0) })} parts={[register]} />
    </p>
  </CardContent>
</Card>
