"use strict";

const chairImage = document.getElementById("chair");
const chairModes = {
  rest: ["assets/chair_posonly.jpg", "가우시안 변형 전의 녹색 의자"],
  deformed: ["assets/chair_posshape.jpg", "좌석을 앞으로 당긴 녹색 의자"]
};
const chairButtons = document.querySelectorAll("[data-chair]");
for (const button of chairButtons) {
  button.addEventListener("click", () => {
    const [source, description] = chairModes[button.dataset.chair];
    chairImage.src = source;
    chairImage.alt = description;
    for (const item of chairButtons) item.setAttribute("aria-pressed", String(item === button));
  });
}

// Orthographic rays through a synthetic phantom. Each material has a distinct
// colour and opacity so moving the ray-entry plane reveals its internal layout.
function buildPhantom(resolution) {
  const layers = 100;
  const plane = resolution * resolution;
  const voxels = new Uint8Array(layers * plane);
  const shading = new Uint8Array(voxels.length);
  for (let k = 0; k < layers; k++) {
    const z = 1 - 2 * k / (layers - 1);
    for (let j = 0; j < resolution; j++) {
      const y = 1.24 - 2.48 * j / (resolution - 1);
      for (let i = 0; i < resolution; i++) {
        const x = 2.48 * i / (resolution - 1) - 1.24;
        const r2 = x*x + 1.18*y*y + 1.10*z*z;
        if (r2 > 1) continue;
        let material = 0;
        let light = .63 + .35 * (-.45*x + .57*y + .68*z);
        if (r2 > .90) material = 1;
        else {
          // A tilted torus surrounds two denser inclusions.
          const u = .91*x + .415*y;
          const v = -.38*x + .83*y + .41*z;
          const w = .17*x - .38*y + .91*z;
          const ring = Math.hypot(u, v) - .54;
          if (ring*ring + w*w < .034) {
            material = 2;
            light = .76 + .19*(w + ring)/.18;
          }
          const large = (x+.15)**2 + (y-.06)**2 + (z+.04)**2;
          const small = (x-.32)**2 + (y+.23)**2 + (z+.31)**2;
          if (large < .067 || small < .031) {
            material = 3;
            light = .72 + .75*(.55*y - .38*x + .7*z);
          }
        }
        if (!material) continue;
        const index = k * plane + j * resolution + i;
        voxels[index] = material;
        shading[index] = Math.round(255 * Math.max(.28, Math.min(1, light)));
      }
    }
  }
  return {layers, plane, voxels, shading};
}

function renderVolume(context, phantom, depth) {
  const {layers, plane, voxels, shading} = phantom;
  const size = context.canvas.width;
  const frame = context.createImageData(size, size);
  const palette = [[0,0,0,0], [133,192,194,.135], [91,215,176,.36], [255,205,118,.48]];
  const start = Math.round((layers - 1) * depth / 100);
  for (let p = 0; p < plane; p++) {
    let r = 0, g = 0, b = 0, remaining = 1;
    for (let k = start; k < layers && remaining > .018; k++) {
      const offset = k * plane + p;
      const kind = voxels[offset];
      if (!kind) continue;
      const [red, green, blue, opacity] = palette[kind];
      const contribution = remaining * opacity * shading[offset] / 255;
      r += red * contribution;
      g += green * contribution;
      b += blue * contribution;
      remaining *= 1 - opacity;
    }
    const index = p * 4;
    frame.data[index] = r + remaining * 21;
    frame.data[index + 1] = g + remaining * 34;
    frame.data[index + 2] = b + remaining * 34;
    frame.data[index + 3] = 255;
  }
  context.putImageData(frame, 0, 0);
}

const volume = document.getElementById("phantom");
const slider = document.getElementById("clip");
const readout = document.getElementById("clip-value");
let phantom;
let context;
let pendingFrame = false;
function draw() {
  pendingFrame = false;
  context ||= volume.getContext("2d", {alpha: false});
  if (!context) return;
  phantom ||= buildPhantom(volume.width);
  renderVolume(context, phantom, Number(slider.value));
}
slider.addEventListener("input", () => {
  readout.textContent = slider.value + "%";
  if (!pendingFrame) {
    pendingFrame = true;
    requestAnimationFrame(draw);
  }
});
if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) {
      draw();
      observer.disconnect();
    }
  }, {rootMargin: "260px"});
  observer.observe(volume);
} else {
  draw();
}

const clipPicker = document.getElementById("clip-select");
clipPicker.addEventListener("change", () => {
  const option = clipPicker.selectedOptions[0];
  const player = document.getElementById("gallery-player");
  const mediaPath = "assets/" + option.value;
  player.pause();
  player.poster = mediaPath + ".jpg";
  player.src = mediaPath + ".mp4";
  player.setAttribute("aria-label", option.textContent);
  document.getElementById("clip-title").textContent = option.textContent;
  document.getElementById("clip-desc").textContent = option.dataset.description;
  document.getElementById("clip-group").textContent = option.parentElement.label;
  document.getElementById("clip-link").href = player.src;
  player.load();
  player.play().catch(() => {});
});

