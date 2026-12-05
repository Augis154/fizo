import { mount } from "svelte";

import "./app.css";
import App from "./App.svelte";
import { getLocale } from "$lib/paraglide/runtime";

// Screen readers and hyphenation go by this.
document.documentElement.lang = getLocale();

mount(App, { target: document.getElementById("app")! });
