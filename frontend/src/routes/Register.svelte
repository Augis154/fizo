<script lang="ts">
  import { toast } from "svelte-sonner";

  import { api, signIn, unwrap } from "$lib/api";
  import Link from "$lib/components/Link.svelte";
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
      toast.success("Account created");
      goto(ROUTES.dashboard);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not register");
    } finally {
      submitting = false;
    }
  };
</script>

<Card class="mx-auto max-w-md">
  <CardHeader>
    <CardTitle>Create an organiser account</CardTitle>
    <CardDescription>Organisers set up sports spaces and their challenges.</CardDescription>
  </CardHeader>

  <CardContent class="space-y-4">
    <form class="space-y-4" onsubmit={submit}>
      <div class="space-y-1.5">
        <Label for="register-name">Name</Label>
        <Input id="register-name" class="h-11 text-base" bind:value={name} required maxlength={255} autocomplete="name" />
      </div>
      <div class="space-y-1.5">
        <Label for="register-email">Email</Label>
        <Input id="register-email" type="email" class="h-11 text-base" bind:value={email} required autocomplete="email" />
      </div>
      <div class="space-y-1.5">
        <Label for="register-password">Password</Label>
        <Input
          id="register-password"
          type="password"
          class="h-11 text-base"
          bind:value={password}
          required
          minlength={8}
          autocomplete="new-password"
        />
        <p class="text-muted-foreground text-xs">At least 8 characters.</p>
      </div>
      <Button type="submit" size="lg" class="h-11 w-full" disabled={submitting || name.trim() === ""}>
        {submitting ? "Creating account…" : "Register"}
      </Button>
    </form>

    <p class="text-muted-foreground text-center text-sm">
      Already registered? <Link to={ROUTES.login} class="underline underline-offset-4">Log in</Link>
    </p>
  </CardContent>
</Card>
