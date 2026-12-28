const stage = document.querySelector("#stage"),
  flag = document.querySelector("#flag");
let phase = 0,
  first = -1;
flag.style.background = palette[0];
function row(i) {
  const r = document.createElement("div");
  const small = phase === 5,
    photo = phase === 3 || phase === 4;
  r.className = small ? "row compact" : "row";
  r.style.height = (small ? 48 : photo ? 88 : 72) + "px";
  r.innerHTML = photo
    ? '<img src="photos/img_' + (i % 24) + '.jpg">Photo #' + i
    : '<i style="background:' +
      palette[i % 24] +
      '"></i><div><b>' +
      (small ? "Row " : "Item #") +
      i +
      "</b><small>" +
      subtitles[i % 5] +
      "</small></div>" +
      (small ? "" : "<span>" + ((i * 7919) % 10000) + "</span>");
  return r;
}
// Chromium supplies scrolling. Recycle only the rows crossing the overscan boundary.
function list() {
  const height = phase <= 2 ? 72 : 88,
    count = phase <= 2 ? 1000 : 300;
  const track = document.createElement("div");
  track.style.height = count * height + "px";
  stage.style.overflowY = "auto";
  stage.style.scrollbarWidth = "none";
  stage.append(track);
  function refresh() {
    const start = Math.max(
      0,
      Math.min(count - 15, Math.floor(stage.scrollTop / height) - 2),
    );
    if (first === start) return;
    if (start < first || first < 0 || start - first >= 15) {
      track.replaceChildren(
        ...Array.from({ length: 15 }, (_, i) => row(i + start)),
      );
      first = start;
    }
    while (first < start) {
      track.firstChild.remove();
      track.append(row(first + 15));
      first++;
    }
    track.style.boxSizing = "border-box";
    track.style.paddingTop = start * height + "px";
  }
  stage.onscroll = refresh;
  refresh();
}
function animate(draw) {
  const times = [],
    start = performance.now();
  function frame(now) {
    const t = Math.max(0, Math.min(4, (now - start) / 1000));
    times.push(performance.now());
    draw(t);
    if (t < 4) requestAnimationFrame(frame);
    else window.timing.record(phase, times);
  }
  requestAnimationFrame(frame);
}
window.onclick = (e) => {
  phase = phase ? phase + 1 : [1, 3, 5, 6, 8][Math.floor(e.clientX / 192)];
  flag.style.background = palette[phase];
  if (phase === 2 || phase === 4)
    return animate((t) => (stage.scrollTop = Math.round(t * 1800)));
  stage.replaceChildren();
  stage.style.transform = "";
  first = -1;
  if (phase === 1 || phase === 3) list(0);
  if (phase === 5)
    stage.append(...Array.from({ length: 600 }, (_, i) => row(i)));
  if (phase === 6 || phase === 7)
    stage.innerHTML = '<div class="count">Count ' + (phase - 6) + "</div>";
  if (phase === 8) {
    const boxes = Array.from({ length: 300 }, (_, i) => {
      const box = document.createElement("div");
      box.style.cssText =
        "position:absolute;width:20px;height:20px;border-radius:4px;background:" +
        palette[i % 24];
      stage.append(box);
      return box;
    });
    animate((t) => {
      for (let i = 0; i < 300; i++) {
        const x = (0.5 + 0.45 * Math.sin(t * (0.5 + (i % 7) * 0.15) + i)) * 940,
          y =
            (0.5 + 0.45 * Math.cos(t * (0.4 + (i % 5) * 0.2) + i * 1.3)) * 620;
        boxes[i].style.transform = "translate(" + x + "px," + y + "px)";
      }
    });
  }
};
