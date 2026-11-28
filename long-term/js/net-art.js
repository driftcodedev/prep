// Drawings for the gear on the Netting tab (NET_KIT in data/fishing-notes.js): plain inline SVG,
// drawn here rather than copied from the makers' sites, whose photos are theirs. Ink is
// currentColor and the blue is the site's --lid, so they follow the page. Sketches, not to scale.
//
// Each is a function of the label a screen reader reads (already escaped by the caller).

const frame = (label, id, body) => `<svg class="ltn-art" viewBox="0 18 360 150" role="img" aria-label="${label}" xmlns="http://www.w3.org/2000/svg" font-size="12" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
  <defs><pattern id="${id}" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0H8M0 0V8" stroke-width="0.7" stroke-opacity="0.4"/></pattern></defs>${body}
</svg>`;

// A measuring line with end ticks: across (y fixed) or up and down (x fixed).
const across = (x1, x2, y) => `<path d="M${x1} ${y}H${x2}M${x1} ${y - 4}v8M${x2} ${y - 4}v8" stroke-width="1"/>`;
const upDown = (x, y1, y2) => `<path d="M${x} ${y1}V${y2}M${x - 4} ${y1}h8M${x - 4} ${y2}h8" stroke-width="1"/>`;
const word = (x, y, text, anchor = "middle") => `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="currentColor" stroke="none">${text}</text>`;

// The hoop net from the side: mouth on the left, seven hoops, a funnel on the 2nd and 4th hoops,
// the tail on the right. 12 ft long is 264 units; 3 ft across is 66.
function hoopNet(label) {
  const hoops = [72, 105, 138, 171, 204, 237, 270];
  const funnel = (x) => `<path d="M${x} 50L${x + 27} 78M${x} 116L${x + 27} 88"/><path d="M${x + 27} 78v10" stroke-dasharray="2 3"/>`;
  return frame(label, "ltn-art-mesh-hoop", `
  <path d="M72 50H270L336 83L270 116H72" fill="url(#ltn-art-mesh-hoop)" stroke-width="1.2"/>
  <g style="color:var(--lid, #1f5f7a)" stroke="currentColor" stroke-width="1.8">${funnel(105)}${funnel(171)}</g>
  ${hoops.map((x) => `<ellipse cx="${x}" cy="83" rx="6" ry="33" stroke-width="2.4"/>`).join("")}
  <path d="M8 83H40M33 77l7 6l-7 6" stroke-width="1.8"/>
  ${word(24, 72, "fish")}
  ${upDown(52, 50, 116)}${word(52, 133, "3 ft")}
  ${across(72, 336, 142)}${word(204, 160, "12 ft")}
  ${word(72, 36, "mouth")}
  <g style="color:var(--lid, #1f5f7a)">${word(125, 36, "funnel")}${word(191, 36, "funnel")}</g>
  ${word(318, 56, "tail")}`);
}

// One wing from the side: a wall of net between two stakes, rope along the top, lead-core rope
// along the bottom. Drawn taller than it is long so the mesh shows.
function wing(label) {
  return frame(label, "ltn-art-mesh-wing", `
  <path d="M56 58Q193 66 330 58V110H56Z" fill="url(#ltn-art-mesh-wing)" stroke="none"/>
  <path d="M56 58Q193 66 330 58" stroke-width="1.8"/>
  <path d="M56 110H330" stroke="currentColor" stroke-width="4" style="color:var(--lid, #1f5f7a)"/>
  <path d="M56 44V122M330 44V122" stroke-width="3.2"/>
  ${word(193, 44, "rope top, no floats")}
  <g style="color:var(--lid, #1f5f7a)">${word(193, 128, "lead-core bottom")}</g>
  ${upDown(36, 58, 110)}${word(36, 128, "3 ft")}
  ${across(56, 330, 142)}${word(193, 160, "25 ft")}`);
}

export const NET_ART = { hoopNet, wing };
