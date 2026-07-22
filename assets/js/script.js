/* ==========================================================================
   SKILLS DATA
   Maps each bubble to its list of skill chips.
   ========================================================================== */
const SKILLS_DATA = {
  programming: {
    color: "#7DD3FC",
    items: ["C", "C++", "Java", "Python"],
  },
  web: {
    color: "#86EFAC",
    items: ["HTML", "CSS", "JavaScript"],
  },
  interest: {
    color: "#C4B5FD",
    items: ["Open Source", "Blockchain", "Cyber Security", "Automation"],
  },
  hobbies: {
    color: "#FDBA74",
    items: ["Football", "Computer Gaming", "Listening to Music"],
  },
};

const prefersReducedMotion = window.matchMedia(
  "(prefers-reduced-motion: reduce)"
).matches;

/* ==========================================================================
   BUILD CHIPS
   For each chip layer, create one chip per skill and position it on an
   outward arc around the owning bubble using CSS custom properties.
   ========================================================================== */
function buildChips() {
  // Gather every bubble's real center + radius once, so each chip can be
  // checked against ALL bubbles, not just the one it belongs to.
  const allBubbles = Object.keys(SKILLS_DATA).map((category) => {
    const el = document.getElementById(`bubble-${category}`);
    const radius = el.offsetWidth / 2;
    return {
      category,
      el,
      radius,
      centerX: el.offsetLeft + radius,
      centerY: el.offsetTop + radius,
    };
  });

  // Reference point for "outward" = the centroid of all bubble centers.
  // We deliberately don't use the .cluster container's own width/height:
  // at some breakpoints the container box shrinks (via CSS) while the
  // bubbles keep their original absolute left/top coordinates, which would
  // make offsetWidth/2 a stale, wrong center.
  const clusterCenterX =
    allBubbles.reduce((sum, b) => sum + b.centerX, 0) / allBubbles.length;
  const clusterCenterY =
    allBubbles.reduce((sum, b) => sum + b.centerY, 0) / allBubbles.length;

  Object.entries(SKILLS_DATA).forEach(([category, data]) => {
    const layer = document.getElementById(`chips-${category}`);
    if (!layer) return;

    const ownBubble = allBubbles.find((b) => b.category === category);
    const bubbleRadius = ownBubble.radius;
    const count = data.items.length;

    // Pin this chip layer exactly over its own bubble (rather than the
    // default full-cluster inset) so a chip's 50%/50% anchor point is the
    // bubble's own center, not the cluster's overall center.
    layer.style.left = `${ownBubble.el.offsetLeft}px`;
    layer.style.top = `${ownBubble.el.offsetTop}px`;
    layer.style.width = `${ownBubble.el.offsetWidth}px`;
    layer.style.height = `${ownBubble.el.offsetHeight}px`;
    layer.style.right = "auto";
    layer.style.bottom = "auto";

    // The center bubble (Programming Languages) is identified explicitly
    // by its role in the layout, rather than inferred by distance — this
    // stays correct regardless of container sizing quirks.
    const isCenterBubble = category === "programming";

    const dx = ownBubble.centerX - clusterCenterX;
    const dy = ownBubble.centerY - clusterCenterY;
    const baseDirection = isCenterBubble
      ? 0
      : (Math.atan2(dy, dx) * 180) / Math.PI;

    data.items.forEach((label, i) => {
      const chip = document.createElement("span");
      chip.className = "chip";
      chip.textContent = label;
      chip.style.setProperty("--chip-color", data.color);
      chip.setAttribute("role", "img");
      chip.setAttribute("aria-label", label);

      // Append first so we can measure its real (text-dependent) size —
      // wide pills need to travel further so they don't swing back over
      // the bubble they came from.
      layer.appendChild(chip);
      const chipRadius = Math.hypot(chip.offsetWidth, chip.offsetHeight) / 2;

      // Spread chips across a tight arc facing outward from the cluster,
      // so they never fan back over neighboring bubbles.
      const angleSpan = Math.min(80, 22 + count * 14);
      const startAngle = -angleSpan / 2;
      const step = count > 1 ? angleSpan / (count - 1) : 0;
      const angleDeg = startAngle + step * i;

      const finalAngle = isCenterBubble
        ? (360 / count) * i - 90 // full ring around the center bubble
        : baseDirection + angleDeg;

      const rad = (finalAngle * Math.PI) / 180;
      const dirX = Math.cos(rad);
      const dirY = Math.sin(rad);

      // Walk outward along this direction until the chip's own footprint
      // clears every bubble on the board (with a small safety buffer).
      const BUFFER = 10;
      let distance = bubbleRadius + chipRadius + BUFFER;
      for (let step2 = 0; step2 < 60; step2++) {
        const chipX = ownBubble.centerX + dirX * distance;
        const chipY = ownBubble.centerY + dirY * distance;

        const collides = allBubbles.some((b) => {
          const d = Math.hypot(chipX - b.centerX, chipY - b.centerY);
          return d < b.radius + chipRadius + BUFFER;
        });

        if (!collides) break;
        distance += 10;
      }

      const x = dirX * distance;
      const y = dirY * distance;

      chip.style.setProperty("--chip-x", `${x}px`);
      chip.style.setProperty("--chip-y", `${y}px`);
      chip.style.transitionDelay = prefersReducedMotion
        ? "0s"
        : `${i * 0.06}s`;
    });
  });
}

/* ==========================================================================
   OPEN / CLOSE LOGIC
   ========================================================================== */
const bubbles = () => Array.from(document.querySelectorAll(".bubble"));

function closeAll() {
  bubbles().forEach((b) => {
    b.classList.remove("is-active", "is-dimmed");
    b.setAttribute("aria-expanded", "false");
  });
  document.querySelectorAll(".chips-layer").forEach((layer) => {
    layer.classList.remove("is-open");
  });
}

function openBubble(bubble) {
  const category = bubble.dataset.category;
  const chipsLayer = document.getElementById(`chips-${category}`);
  const alreadyOpen = bubble.classList.contains("is-active");

  closeAll();

  if (alreadyOpen) return; // toggle off if it was already open

  bubble.classList.add("is-active");
  bubble.setAttribute("aria-expanded", "true");
  chipsLayer.classList.add("is-open");

  bubbles()
    .filter((b) => b !== bubble)
    .forEach((b) => b.classList.add("is-dimmed"));
}

function triggerRipple(bubble) {
  const ripple = bubble.querySelector(".bubble-ripple");
  ripple.classList.remove("is-rippling");
  // Force reflow so the animation can restart
  void ripple.offsetWidth;
  ripple.classList.add("is-rippling");
}

/* ==========================================================================
   EVENT WIRING
   ========================================================================== */
function initBubbleInteractions() {
  bubbles().forEach((bubble) => {
    bubble.addEventListener("click", () => {
      triggerRipple(bubble);
      openBubble(bubble);
    });

    bubble.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        triggerRipple(bubble);
        openBubble(bubble);
      }
      if (e.key === "Escape") {
        closeAll();
      }
    });
  });

  // Click outside the cluster closes any open bubble
  document.addEventListener("click", (e) => {
    const cluster = document.getElementById("cluster");
    if (!cluster.contains(e.target)) {
      closeAll();
    }
  });
}

/* ==========================================================================
   MOUSE PARALLAX
   Bubbles subtly follow the cursor within the cluster for a premium,
   tactile feel. Skipped entirely if reduced motion is requested.
   ========================================================================== */
function initParallax() {
  if (prefersReducedMotion) return;

  const cluster = document.getElementById("cluster");

  cluster.addEventListener("pointermove", (e) => {
    const rect = cluster.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width - 0.5;
    const relY = (e.clientY - rect.top) / rect.height - 0.5;

    bubbles().forEach((bubble) => {
      if (bubble.classList.contains("is-active")) return;
      const strength = 10; // max px shift
      const x = relX * strength;
      const y = relY * strength;
      bubble.style.setProperty("--parallax-x", `${x}px`);
      bubble.style.transform += ""; // no-op keeps hover transitions intact
      bubble.style.translate = `${x}px ${y}px`;
    });
  });

  cluster.addEventListener("pointerleave", () => {
    bubbles().forEach((bubble) => {
      bubble.style.translate = "0px 0px";
    });
  });
}

/* ==========================================================================
   FLOATING PARTICLES
   Generates a handful of small dots that drift upward behind the cluster.
   ========================================================================== */
function initParticles() {
  if (prefersReducedMotion) return;

  const container = document.getElementById("particles");
  const particleCount = 18;

  for (let i = 0; i < particleCount; i++) {
    const p = document.createElement("span");
    p.className = "particle";
    const left = Math.random() * 100;
    const duration = 8 + Math.random() * 10;
    const delay = Math.random() * 10;
    const bottom = Math.random() * 40;

    p.style.left = `${left}%`;
    p.style.bottom = `${bottom}%`;
    p.style.animationDuration = `${duration}s`;
    p.style.animationDelay = `${delay}s`;

    container.appendChild(p);
  }
}

/* ==========================================================================
   SIDEBAR "SHOW CONTACTS" TOGGLE (mobile)
   ========================================================================== */
function initSidebarToggle() {
  const sidebar = document.querySelector("[data-sidebar]");
  const sidebarBtn = document.querySelector("[data-sidebar-btn]");
  if (!sidebar || !sidebarBtn) return;

  sidebarBtn.addEventListener("click", () => {
    sidebar.classList.toggle("active");
  });
}

/* ==========================================================================
   INIT
   ========================================================================== */
document.addEventListener("DOMContentLoaded", () => {
  buildChips();
  initBubbleInteractions();
  initParallax();
  initParticles();
  initSidebarToggle();
});
