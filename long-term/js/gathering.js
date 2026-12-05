// The Gathering view. Only its heading for now (data/gathering.js holds the words).

import { GATHER_PAGE } from "../data/gathering.js";
import { esc } from "./geo.js";

export function renderGathering(page = GATHER_PAGE) {
  return `
    <section class="ltg" aria-labelledby="ltg-heading">
      <h2 id="ltg-heading" class="section-title">${esc(page.heading)}</h2>
    </section>`;
}
