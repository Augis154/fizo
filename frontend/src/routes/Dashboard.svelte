<script lang="ts">
  import { api, unwrap } from "$lib/api";
  import { Alert, AlertDescription, AlertTitle } from "$lib/components/ui/alert";
  import { Badge } from "$lib/components/ui/badge";
  import { Card, CardDescription, CardHeader, CardTitle } from "$lib/components/ui/card";
  import { Skeleton } from "$lib/components/ui/skeleton";

  // Fetched rather than read from the session, so the page shows what the server holds now.
  const account = $derived((async () => unwrap(await api.users.me.$get()))());
</script>

{#await account}
  <Skeleton class="h-24 w-full" />
{:then user}
  <Card>
    <CardHeader>
      <CardTitle class="flex flex-wrap items-center gap-2">
        {user.name}
        <Badge variant="secondary" class="capitalize">{user.role}</Badge>
      </CardTitle>
      <CardDescription>{user.email}</CardDescription>
    </CardHeader>
  </Card>
{:catch error}
  <Alert variant="destructive">
    <AlertTitle>Could not load your account</AlertTitle>
    <AlertDescription>{error.message}</AlertDescription>
  </Alert>
{/await}
