// A view with nothing in it yet: only its heading, the tab's name. app.js draws one for each tab in
// its TOPICS list; a tab leaves that list once it gets its own view module.

import { esc } from "./geo.js";

export function renderTopic(id, heading) {
  return `
    <section class="lt-topic" aria-labelledby="lt-${esc(id)}-heading">
      <h2 id="lt-${esc(id)}-heading" class="section-title">${esc(heading)}</h2>
    </section>`;
}
