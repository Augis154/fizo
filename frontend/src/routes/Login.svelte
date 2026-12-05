<script lang="ts">
  import { toast } from "svelte-sonner";

  import { api, signIn, unwrap } from "$lib/api";
  import Link from "$lib/components/Link.svelte";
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
      toast.success(`Welcome back, ${user.name}`);
      goto(ROUTES.dashboard);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not log in");
    } finally {
      submitting = false;
    }
  };
</script>

<Card class="mx-auto max-w-md">
  <CardHeader>
    <CardTitle>Organiser log in</CardTitle>
    <CardDescription>Taking part in a space? You need no account, only your join link.</CardDescription>
  </CardHeader>

  <CardContent class="space-y-4">
    <form class="space-y-4" onsubmit={submit}>
      <div class="space-y-1.5">
        <Label for="login-email">Email</Label>
        <Input id="login-email" type="email" class="h-11 text-base" bind:value={email} required autocomplete="email" />
      </div>
      <div class="space-y-1.5">
        <Label for="login-password">Password</Label>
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
        {submitting ? "Logging in…" : "Log in"}
      </Button>
    </form>

    <p class="text-muted-foreground text-center text-sm">
      No account? <Link to={ROUTES.register} class="underline underline-offset-4">Register</Link>
    </p>
  </CardContent>
</Card>
