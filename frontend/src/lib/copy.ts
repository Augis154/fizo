import { toast } from "svelte-sonner";

import { m } from "$lib/paraglide/messages";

/** The older route, for pages the async clipboard API is withheld from (plain HTTP on a LAN address). */
const copyWithSelection = (text: string) => {
  const field = document.createElement("textarea");
  field.value = text;
  field.setAttribute("readonly", "");
  field.style.position = "fixed";
  field.style.opacity = "0";
  document.body.append(field);
  field.select();
  try {
    return document.execCommand("copy");
  } finally {
    field.remove();
  }
};

/** Copies a link to the clipboard and says whether that worked. */
export const copyLink = async (link: string) => {
  let copied = false;
  try {
    await navigator.clipboard.writeText(link);
    copied = true;
  } catch {
    copied = copyWithSelection(link);
  }
  if (copied) toast.success(m.common_link_copied());
  else toast.error(m.common_link_copy_failed());
};
