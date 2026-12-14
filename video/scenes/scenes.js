/* Bunchwatch's scenes. One world: Orchard Road at night, a bus stop, a crowd, and the
 * buses that bunch. Numbers drawn here are measured (STORYBOARD.md says where from). */
(() => {
  const { tw, keys, prog, ease, clamp, el, place, rng } = Stage;
  const SAFE = "#3f9c84";
  const CRIT = "#c4453d";
  const AMBER = "#e0902a";
  const INK = "#0f1222";

  // --- pieces --------------------------------------------------------------
  /** A bus side-on: 380 x 140, `heads` passengers showing in the windows. */
  function bus(parent, { num = "65", heads = 10, seed = 1 } = {}) {
    const g = el("svg", { viewBox: "0 0 380 150", width: 380, height: 150, class: "st-abs" }, parent);
    el("rect", { x: 4, y: 6, width: 372, height: 120, rx: 18, fill: "#dcd5c8" }, g);
    el("rect", { x: 4, y: 96, width: 372, height: 10, fill: "#7a4fa3" }, g); // the livery stripe
    el("rect", { x: 300, y: 14, width: 66, height: 26, rx: 5, fill: INK }, g);
    el("text", { x: 333, y: 34, "text-anchor": "middle", fill: "#ffb37a", "font-family": "JetBrains Mono", "font-size": 19, "font-weight": 600 }, g, num);
    const r = rng(seed);
    const win = [];
    for (let i = 0; i < 6; i++) {
      const x = 18 + i * 46;
      el("rect", { x, y: 44, width: 40, height: 44, rx: 5, fill: "#3a3550" }, g);
      el("rect", { x, y: 44, width: 40, height: 44, rx: 5, fill: "#ffcf99", opacity: 0.32 }, g);
      win.push(x);
    }
    el("rect", { x: 300, y: 46, width: 30, height: 76, rx: 4, fill: "#2a2740" }, g); // the door
    el("rect", { x: 336, y: 44, width: 32, height: 44, rx: 5, fill: "#ffcf99", opacity: 0.5 }, g);
    const people = [];
    for (let i = 0; i < 14; i++) {
      const x = win[i % 6] + 8 + (i >= 6 ? 16 : 0) + r() * 6;
      const y = i >= 12 ? 60 : 58 + r() * 6;
      const p = el("g", {}, g);
      el("circle", { cx: x + 6, cy: y, r: 7.5, fill: "#1c1930" }, p);
      el("rect", { x: x - 2, y: y + 7, width: 16, height: 22, rx: 6, fill: "#1c1930" }, p);
      people.push(p);
    }
    for (const cx of [72, 300]) {
      el("circle", { cx, cy: 128, r: 19, fill: "#14121f" }, g);
      el("circle", { cx, cy: 128, r: 8, fill: "#5a5670" }, g);
    }
    el("circle", { cx: 372, cy: 110, r: 6, fill: "#fff1c9" }, g);
    const set = (n) => people.forEach((p, i) => p.setAttribute("opacity", i < n ? 1 : 0));
    set(heads);
    return { g, set };
  }

  const TONES = ["#b9b0c9", "#9a90b5", "#c9a98f", "#8db3ad", "#b58e9e", "#a3a8c9"];
  /** A person standing, feet at (x, y). */
  function person(parent, i) {
    const g = el("svg", { viewBox: "0 0 40 90", width: 40, height: 90, class: "st-abs" }, parent);
    const c = TONES[i % TONES.length];
    el("circle", { cx: 20, cy: 13, r: 11, fill: c }, g);
    el("rect", { x: 7, y: 27, width: 26, height: 40, rx: 11, fill: c, opacity: 0.9 }, g);
    el("rect", { x: 10, y: 60, width: 8, height: 28, rx: 4, fill: c, opacity: 0.75 }, g);
    el("rect", { x: 22, y: 60, width: 8, height: 28, rx: 4, fill: c, opacity: 0.75 }, g);
    return g;
  }

  function street(layer) {
    el("div", { class: "bw-kerb" }, layer);
    el("div", { class: "bw-road" }, layer);
    const dashes = [];
    for (let i = 0; i < 12; i++) dashes.push(el("div", { class: "bw-dash" }, layer));
    const shelter = el("svg", { viewBox: "0 0 360 260", width: 360, height: 260, class: "bw-shelter" }, layer);
    el("rect", { x: 10, y: 0, width: 340, height: 22, rx: 6, fill: "#2c2f4d" }, shelter);
    el("rect", { x: 22, y: 22, width: 8, height: 236, fill: "#2c2f4d" }, shelter);
    el("rect", { x: 330, y: 22, width: 8, height: 236, fill: "#2c2f4d" }, shelter);
    el("rect", { x: 30, y: 30, width: 300, height: 120, rx: 4, fill: "#8fa3c8", opacity: 0.08 }, shelter);
    el("rect", { x: 250, y: -64, width: 70, height: 56, rx: 8, fill: "#2c2f4d" }, shelter);
    el("text", { x: 285, y: -28, "text-anchor": "middle", fill: "#ffb37a", "font-family": "Barlow Condensed", "font-weight": 700, "font-size": 28 }, shelter, "BUS");
    place(shelter, 1010, 548);
    return (t, pan = 0) => {
      dashes.forEach((d, i) => place(d, ((i * 180 - pan) % 2160 + 2160) % 2160 - 120, 0));
      place(shelter, 1010 - pan, 548);
    };
  }

  function pill(layer, cls, text) {
    return el("div", { class: `bw-pill ${cls}` }, layer, text);
  }
  function show(node, t, at, out = 1e9, dy = 16) {
    const a = prog(t, at, at + 0.35) * (1 - prog(t, out, out + 0.35));
    node.style.opacity = a;
    return (1 - ease.out(prog(t, at, at + 0.35))) * dy;
  }

  // --- 1: Hook -------------------------------------------------------------
  Stage.shot(1, (ctx) => {
    const L = ctx.layer;
    const road = street(L);
    const crowdLayer = el("div", { class: "st-layer" }, L);
    const busA = bus(L, { num: "65", heads: 14, seed: 3 });
    const busB = bus(L, { num: "65", heads: 2, seed: 9 });
    const packed = pill(L, "packed", "Packed");
    const empty = pill(L, "seats", "Half empty");
    const label = ctx.label("Orchard Road", 0.2, { x: 56, y: 108 });

    const r = rng(11);
    const crowd = [];
    for (let i = 0; i < 10; i++) {
      const p = person(crowdLayer, i);
      crowd.push({ p, home: 1060 + (i % 5) * 52 + r() * 12, row: i < 5 ? 0 : 1, arrive: i < 5 ? -1 : 0.3 + (i - 5) * 0.45, phase: r() * 6 });
    }
    const tThen = ctx.word("then");
    const tShow = ctx.word("show");
    const tFirst = ctx.word("first");
    const tPacked = ctx.word("packed");
    const tEmpty = ctx.word("empty");
    const aStop = 700;
    const bStop = 290;

    return (t) => {
      road(t);
      const ax = keys(t, [[tThen - 0.4, -420], [tShow + 0.3, aStop]], ease.out);
      const bx = keys(t, [[tShow - 0.2, -420], [tFirst + 0.1, bStop]], ease.out);
      const bob = (x, k) => Math.sin(t * 9 + k) * (x === aStop || x === bStop ? 0.6 : 1.6);
      place(busA.g, ax, 696 + bob(ax, 0));
      place(busB.g, bx, 696 + bob(bx, 2));
      let boarded = 0;
      crowd.forEach((c, i) => {
        const walkIn = c.arrive < 0 ? 1 : ease.out(prog(t, c.arrive, c.arrive + 0.8));
        let x = c.home + (1 - walkIn) * 520;
        let y = 718 + c.row * 18;
        let a = c.arrive < 0 ? 1 : prog(t, c.arrive, c.arrive + 0.3);
        // seven squeeze on to the first bus; three are left at the stop
        if (i < 7) {
          const go = tFirst - 0.2 + i * 0.18;
          const k = ease.inOut(prog(t, go, go + 0.7));
          x = x + (aStop + 300 - x) * k;
          a *= 1 - prog(t, go + 0.5, go + 0.7);
          if (k >= 1) boarded++;
        }
        y += Math.sin(t * 2.2 + c.phase) * 1.5;
        place(c.p, x, y);
        c.p.style.opacity = a;
      });
      busA.set(Math.min(14, 9 + boarded));
      place(packed, ax + 120, 640 - show(packed, t, tPacked - 0.1));
      place(empty, bx + 100, 640 - show(empty, t, tEmpty - 0.5));
      label(t);
    };
  });

  // --- 2: Why it happens ---------------------------------------------------
  Stage.shot(2, (ctx) => {
    const L = ctx.layer;
    el("div", { class: "st-layer", style: { background: "linear-gradient(180deg, rgba(7,10,24,.55), rgba(7,10,24,.2))" } }, L);
    const Y = 600;
    const X0 = 170;
    const X1 = 1750;
    const line = el("svg", { viewBox: "0 0 1920 1080", width: 1920, height: 1080, class: "st-abs" }, L);
    const track = el("line", { x1: X0, y1: Y, x2: X1, y2: Y, stroke: "rgba(255,255,255,.22)", "stroke-width": 8, "stroke-linecap": "round" }, line);
    const stops = [300, 560, 820, 1080, 1340, 1600];
    const dots = [];
    const r = rng(5);
    stops.forEach((x, i) => {
      el("circle", { cx: x, cy: Y, r: 14, fill: "#141a38", stroke: "rgba(255,255,255,.55)", "stroke-width": 4 }, line);
      const crowd = [];
      for (let k = 0; k < 6; k++) {
        crowd.push(el("circle", { cx: x - 30 + (k % 3) * 30, cy: Y - 48 - Math.floor(k / 3) * 28, r: 10, fill: TONES[(i + k) % 6] }, line));
      }
      dots.push({ x, crowd, n: 3 + Math.floor(r() * 3) });
    });
    const gap = el("g", {}, line);
    const gapLine = el("line", { y1: Y + 58, y2: Y + 58, stroke: "rgba(255,255,255,.45)", "stroke-width": 3, "stroke-dasharray": "8 8" }, gap);
    const gapText = el("text", { y: Y + 96, fill: "var(--text-muted)", "font-family": "JetBrains Mono", "font-size": 24, "text-anchor": "middle" }, gap, "a long gap behind them");
    const mkBus = (fill) => {
      const g = el("g", {}, line);
      el("rect", { x: -38, y: -20, width: 76, height: 40, rx: 12, fill, stroke: "#0b0e1c", "stroke-width": 3 }, g);
      const bar = el("rect", { x: -28, y: 4, width: 56, height: 8, rx: 4, fill: "rgba(0,0,0,.35)" }, g);
      const load = el("rect", { x: -28, y: 4, width: 20, height: 8, rx: 4, fill: CRIT }, g);
      el("rect", { x: -28, y: -12, width: 56, height: 12, rx: 3, fill: "#2a2740" }, g);
      return { g, bar, load };
    };
    const A = mkBus("#dcd5c8");
    const B = mkBus("#dcd5c8");
    const ring = el("ellipse", { cy: Y, rx: 120, ry: 50, fill: "none", stroke: AMBER, "stroke-width": 4 }, line);
    const def = ctx.def("Bus bunching", "Two buses on one route that arrive together.", ctx.word("bunching") - 0.1, { x: 1180, y: 150, hold: 3.4 });
    const brand = el("div", { class: "bw-brand" }, L, "BUNCHWATCH");
    const tBrand = ctx.word("bunchwatch") - 0.15;
    const tPicks = ctx.word("picks");
    const tCatch = ctx.word("catches");
    const end = ctx.dur;

    // The front bus stops at every crowded stop it passes; the one behind rolls through.
    const dwell = 0.55;
    const aPath = [[0, 470]];
    let at = tPicks - 0.3;
    for (const x of [560, 820, 1080]) {
      aPath.push([at, x]);
      aPath.push([at + dwell, x]);
      at += dwell + 0.5;
    }
    aPath.push([end, 1250]);
    const axAt = (t) => keys(t, aPath, ease.inOut);
    const tc = tCatch + 0.5;
    const passed = new Map();

    return (t) => {
      const ax = axAt(t);
      const bx = t < tc ? tw(t, 0, tc, 150, axAt(tc) - 110, ease.inOut) : ax - 110;
      A.g.setAttribute("transform", `translate(${ax} ${Y})`);
      B.g.setAttribute("transform", `translate(${bx} ${Y})`);
      let picked = 0;
      dots.forEach((d) => {
        let k = d.n;
        if (ax >= d.x - 2 && d.x > 470) {
          picked += d.n; // the front bus takes everyone
          if (!passed.has(d.x)) passed.set(d.x, t);
          k = 0;
        }
        if (bx > d.x + 60) {
          // behind the pair nobody is coming, and the stop fills up again
          k = Math.floor(prog(t, tCatch, tCatch + 2.2) * (d.n + 2));
        }
        d.crowd.forEach((c, i) => c.setAttribute("opacity", i < k ? 1 : 0));
      });
      A.load.setAttribute("width", clamp(20 + picked * 3.2, 20, 56));
      A.load.setAttribute("fill", picked > 6 ? CRIT : AMBER);
      B.load.setAttribute("width", 10);
      B.load.setAttribute("fill", SAFE);
      const close = prog(ax - bx, 170, 115);
      ring.setAttribute("cx", (ax + bx) / 2);
      ring.setAttribute("opacity", close * (0.6 + 0.4 * Math.sin(t * 6)));
      // the gap that opens behind the pair
      gap.setAttribute("opacity", prog(t, tCatch - 0.3, tCatch + 0.3));
      gapLine.setAttribute("x1", X0 + 10);
      gapLine.setAttribute("x2", Math.max(X0 + 10, bx - 60));
      gapText.setAttribute("x", (X0 + bx - 50) / 2);
      track.setAttribute("opacity", 1);
      def(t);
      const b = prog(t, tBrand, tBrand + 0.5);
      brand.style.opacity = b;
      brand.style.letterSpacing = `${tw(t, tBrand, tBrand + 0.9, 0.18, 0.04, ease.out)}em`;
      place(brand, 0, 250 + (1 - ease.out(b)) * 20);
    };
  });

  // --- 3: Stop board (app) -------------------------------------------------
  Stage.shot(3, (ctx) => {
    const L = ctx.layer;
    const road = street(L);
    const label = ctx.label("Saturday, 7:53 pm, Orchard Road", 0.3, { x: 56, y: 108 });
    const panel = ctx.panel({
      url: "bunchwatch · YMCA",
      frame: [[0, [310, 1120, 1300, 800]], [0.7, [310, 170, 1300, 800]]],
      // search box first, then the service cards and their crowd levels (board layout, 1920x1080)
      view: [[0, [360, 40, 1200]], [ctx.line.start + 2.4, [360, 40, 1200]], [ctx.line.start + 3.6, [360, 360, 1200]], [ctx.dur, [370, 520, 920]]],
    });
    return async (t) => {
      road(t);
      label(t);
      await panel(t);
    };
  });

  // --- app shots: the panel sits in the street, zoomed to what the line is about ---
  function appShot(n, { url, frame, view, label }) {
    Stage.shot(n, (ctx) => {
      const L = ctx.layer;
      const road = street(L);
      el("div", { class: "st-layer", style: { background: "rgba(7,10,24,.35)" } }, L);
      const lab = label ? ctx.label(label, 0.3, { x: 56, y: 108 }) : null;
      const panel = ctx.panel({ url, frame: frame(ctx), view: view(ctx) });
      return async (t) => {
        road(t, t * 12);
        if (lab) lab(t);
        await panel(t);
      };
    });
  }
  const FRAME = [310, 150, 1300, 820];
  const still = (ctx) => [[0, FRAME]];
  appShot(4, { url: "bunchwatch · YMCA", frame: still,
    view: (c) => [[0, [370, 520, 920]], [c.line.start + 1.0, [360, 500, 760]], [c.dur, [365, 510, 700]]] });
  appShot(6, { url: "bunchwatch · YMCA to Orchard Stn", frame: (c) => [[0, [2000, 150, 1300, 820]], [0.6, FRAME]],
    // the trip page: from/to, then "Take the 14...", then every bus that goes there
    view: (c) => [[0, [360, 60, 1200]], [c.line.start + 1.6, [360, 60, 1200]], [c.line.start + 3.0, [360, 360, 1200]], [c.dur, [360, 420, 1100]]] });
  appShot(8, { url: "bunchwatch · route 190", frame: still,
    // the radar: stats and the route line, then in on the amber pairs
    view: (c) => [[0, [360, 380, 1200]], [c.line.start + 1.5, [360, 380, 1200]], [c.dur, [370, 540, 900]]] });
  appShot(9, { url: "bunchwatch · city", frame: still,
    // the city: counts and the half hour, then the map and what to do at each stop
    view: (c) => [[0, [360, 300, 1200]], [c.line.start + 1.2, [360, 300, 1200]], [c.dur, [360, 520, 950]]] });

  // --- 5: Let it go ----------------------------------------------------------
  Stage.shot(5, (ctx) => {
    const L = ctx.layer;
    const road = street(L);
    const crowdLayer = el("div", { class: "st-layer" }, L);
    const busA = bus(L, { num: "65", heads: 14, seed: 3 });
    const busB = bus(L, { num: "65", heads: 2, seed: 9 });
    L.appendChild(crowdLayer); // the riders stand in front, so you see who waits
    const packed = pill(L, "packed", "Packed");
    const seats = pill(L, "seats", "Seats");
    const timer = el("div", { class: "bw-timer" }, L, "0 s");
    const riders = [0, 1, 2].map((i) => person(crowdLayer, i + 6));
    const me = person(crowdLayer, 3);
    me.style.filter = "drop-shadow(0 0 10px #ffb37a)";
    const tLet = ctx.word("let");
    const tWait = ctx.word("wait");
    const tSeat = ctx.word("seat");
    const tGo = ctx.word("go");
    return (t) => {
      road(t);
      const ax = keys(t, [[tGo - 0.2, 700], [tWait + 0.9, 2200]], ease.in);
      const bx = keys(t, [[tWait + 0.6, 290], [tSeat - 0.3, 700]], ease.inOut);
      place(busA.g, ax, 696 + Math.sin(t * 9) * (ax > 700 ? 1.6 : 0.6));
      place(busB.g, bx, 696 + Math.sin(t * 9 + 2) * 0.6);
      riders.forEach((r, i) => place(r, 1160 + i * 60, 720 + Math.sin(t * 2 + i) * 1.5));
      // the rider steps back from the packed bus, then onto the one with seats
      const back = ease.out(prog(t, tLet - 0.1, tLet + 0.6));
      const board = ease.inOut(prog(t, tSeat, tSeat + 0.8));
      place(me, 1090 + back * 40 - board * 90, 718 + Math.sin(t * 2.4) * 1.5);
      me.style.opacity = 1 - prog(t, tSeat + 0.6, tSeat + 0.85);
      busB.set(board > 0.9 ? 3 : 2);
      place(packed, ax + 130, 640 - show(packed, t, 0.1, tWait));
      place(seats, bx + 140, 640 - show(seats, t, tSeat - 0.7));
      const secs = Math.round(tw(t, tWait, tSeat - 0.2, 0, 40, ease.inOut));
      timer.textContent = `${secs} s`;
      place(timer, 1250, 470 - show(timer, t, tWait - 0.2, tSeat + 1.2));
    };
  });

  // --- 7: Upstream: the whole route --------------------------------------------
  Stage.shot(7, (ctx) => {
    const L = ctx.layer;
    el("div", { class: "st-layer", style: { background: "linear-gradient(180deg, rgba(7,10,24,.6), rgba(7,10,24,.25))" } }, L);
    const svg = el("svg", { viewBox: "0 0 1920 1080", width: 1920, height: 1080, class: "st-abs" }, L);
    const world = el("g", {}, svg);
    const d = "M 120 760 C 360 760 420 420 700 430 S 980 700 1200 640 S 1500 300 1800 330";
    const path = el("path", { d, fill: "none", stroke: "rgba(255,255,255,.22)", "stroke-width": 10, "stroke-linecap": "round" }, world);
    const len = path.getTotalLength();
    const stops = [];
    const r = rng(21);
    for (let i = 0; i < 13; i++) {
      const at = (len * (i + 0.5)) / 13;
      const pt = path.getPointAtLength(at);
      el("circle", { cx: pt.x, cy: pt.y, r: 9, fill: "#141a38", stroke: "rgba(255,255,255,.55)", "stroke-width": 3 }, world);
      const dots = [];
      for (let k = 0; k < 8; k++) {
        dots.push(el("circle", { cx: pt.x - 21 + (k % 4) * 14, cy: pt.y - 26 - Math.floor(k / 4) * 14, r: 5.5, fill: TONES[(i + k) % 6] }, world));
      }
      stops.push({ at, dots, base: 1 + Math.floor(r() * 2) });
    }
    const N = 12;
    const buses = [];
    for (let i = 0; i < N; i++) {
      const g = el("g", {}, world);
      const halo = el("circle", { r: 26, fill: AMBER, opacity: 0 }, g);
      const body = el("rect", { x: -16, y: -10, width: 32, height: 20, rx: 6, fill: "#dcd5c8", stroke: "#0b0e1c", "stroke-width": 2.5 }, g);
      buses.push({ g, halo, body });
    }
    const tPairs = ctx.word("pairs");
    const tGap = ctx.word("gap");
    const tWait = ctx.word("waiting");
    const def = ctx.label("Route 190, every bus at once", 0.4, { x: 56, y: 108 });
    return (t) => {
      // the camera pulls back from one stop to the whole route
      const z = keys(t, [[0, 2.6], [1.6, 1]], ease.inOut);
      const focus = path.getPointAtLength(stops[6].at);
      world.setAttribute("transform", `translate(${960 - focus.x * z + (focus.x - 960) * (z - 1) / (2.6 - 1) * 0} ${540 - focus.y * z}) scale(${z})`);
      if (z <= 1.0001) world.setAttribute("transform", "");
      const drift = ease.inOut(prog(t, 1.2, tPairs + 0.4));
      const positions = [];
      for (let i = 0; i < N; i++) {
        const even = len / N;
        // pairs: every odd bus closes up on the even one ahead of it
        const pairPull = i % 2 === 1 ? drift * even * 0.78 : 0;
        let s = (i * even + t * 42 + pairPull) % len;
        positions.push(s);
        const pt = path.getPointAtLength(s);
        const b = buses[i];
        b.g.setAttribute("transform", `translate(${pt.x} ${pt.y})`);
        const amber = prog(t, tPairs - 0.2, tPairs + 0.3);
        b.body.setAttribute("fill", amber > 0.5 ? "#f0b45e" : "#dcd5c8");
        b.halo.setAttribute("opacity", amber * (0.18 + 0.12 * Math.sin(t * 5 + i)));
      }
      // stops in a long gap fill up: nobody has come for a while
      stops.forEach((st) => {
        let behind = Infinity;
        for (const p of positions) {
          const dd = (st.at - p + len) % len; // distance back to the last bus that passed
          behind = Math.min(behind, dd);
        }
        const grow = prog(t, tGap - 0.6, tWait + 0.5);
        const k = Math.round(st.base + grow * clamp(behind / (len / N), 0, 2) * 3);
        st.dots.forEach((c, i) => c.setAttribute("opacity", i < k ? 1 : 0));
      });
      def(t);
    };
  });

  // --- 10: When and where (patterns.json) -------------------------------------
  Stage.shot(10, async (ctx) => {
    const L = ctx.layer;
    el("div", { class: "st-layer", style: { background: "rgba(7,10,24,.55)" } }, L);
    const data = await (await fetch("/api/app/data/patterns.json")).json();
    const hours = data.hours;
    const stops = data.stops.slice(0, 10);
    const svg = el("svg", { viewBox: "0 0 1920 1080", width: 1920, height: 1080, class: "st-abs" }, L);
    const X = 390;
    const Y = 230;
    const CW = 62;
    const CH = 52;
    const max = Math.max(...stops.flatMap((s) => s.per_hour));
    const fmtH = (h) => (h === 12 ? "12 pm" : h > 12 ? `${h - 12} pm` : `${h} am`);
    hours.forEach((h, j) => {
      if (j % 2 === 0) el("text", { x: X + j * CW + CW / 2, y: Y - 18, fill: "var(--text-muted)", "font-family": "JetBrains Mono", "font-size": 18, "text-anchor": "middle" }, svg, fmtH(h));
    });
    const cells = [];
    stops.forEach((s, i) => {
      el("text", { x: X - 16, y: Y + i * CH + CH / 2 + 7, fill: "var(--text-muted)", "font-family": "JetBrains Mono", "font-size": 19, "text-anchor": "end" }, svg, s.name);
      s.per_hour.forEach((v, j) => {
        const c = el("rect", { x: X + j * CW + 3, y: Y + i * CH + 3, width: CW - 6, height: CH - 6, rx: 6, fill: "#e0902a", opacity: 0 }, svg);
        cells.push({ c, v, i, j });
      });
    });
    const worstJ = hours.indexOf(20);
    const worstI = stops.findIndex((s) => s.name.startsWith("Somerset"));
    const colBox = el("rect", { x: X + worstJ * CW, y: Y - 2, width: CW, height: CH * stops.length + 4, rx: 8, fill: "none", stroke: "#ffd9a8", "stroke-width": 4, opacity: 0 }, svg);
    const rowBox = el("rect", { x: X - 250, y: Y + worstI * CH, width: 250 + CW * hours.length, height: CH, rx: 8, fill: "none", stroke: "#ffd9a8", "stroke-width": 3, opacity: 0 }, svg);
    const big = el("div", { class: "bw-big", style: { fontSize: "150px" } }, L, "0");
    const cap = el("div", { class: "bw-cap" }, L, `bunches in ${Math.round(data.hours_recorded)} hours at 10 stops`);
    const worst = el("div", { class: "st-card st-label" }, L, "8 pm, Somerset on Orchard Road");
    const total = data.total;
    const s190 = data.services.find((x) => x.svc === "190");
    const share = s190.count / total;
    const barBox = el("div", { class: "st-abs", style: { width: "420px" } }, L);
    const barLab = el("div", { class: "bw-cap", style: { position: "static", marginBottom: "10px", color: "var(--text)" } }, barBox, "Service 190");
    const track = el("div", { style: { height: "26px", borderRadius: "13px", background: "rgba(255,255,255,.12)", position: "relative" } }, barBox);
    const fill = el("div", { style: { position: "absolute", left: 0, top: 0, bottom: 0, borderRadius: "13px", background: "#e0902a" } }, track);
    const pct = el("div", { class: "bw-big", style: { position: "static", fontSize: "64px", marginTop: "12px" } }, barBox, "0%");
    const pctCap = el("div", { class: "bw-cap", style: { position: "static" } }, barBox, "of every bunch");
    const tFill = ctx.line.start + 0.2;
    const tStops = ctx.word("stops");
    const tEight = ctx.word("eight");
    const tOrchard = ctx.word("orchard");
    const tFour = ctx.word("four");
    const push = el("div", { class: "st-layer" }, L);
    [...L.children].filter((c) => c !== push).slice(1).forEach((c) => push.appendChild(c));
    return (t) => {
      push.style.transform = `scale(${tw(t, 0, ctx.dur, 1, 1.05, ease.lin)})`;
      cells.forEach(({ c, v, j }) => {
        const at = tFill + (j / hours.length) * (tStops - tFill);
        c.setAttribute("opacity", prog(t, at, at + 0.3) * (0.08 + 0.92 * (v / max)));
      });
      big.textContent = String(Math.round(tw(t, tFill, tStops + 0.3, 0, total, ease.out)));
      place(big, 1380, 210);
      place(cap, 1384, 370);
      colBox.setAttribute("opacity", prog(t, tEight - 0.1, tEight + 0.3) * (0.7 + 0.3 * Math.sin(t * 5)));
      rowBox.setAttribute("opacity", prog(t, tOrchard - 0.1, tOrchard + 0.3));
      worst.style.opacity = prog(t, tEight, tEight + 0.35);
      place(worst, 1384, 440);
      barBox.style.opacity = prog(t, tFour - 0.3, tFour);
      place(barBox, 1384, 560);
      const k = ease.out(prog(t, tFour, tFour + 1.2));
      fill.style.width = `${k * share * 100}%`;
      pct.textContent = `${Math.round(k * share * 100)}%`;
      barLab.textContent = "Service 190";
      pctCap.textContent = "of every bunch";
    };
  });

  // --- 11: Fewer false alarms ---------------------------------------------------
  Stage.shot(11, (ctx) => {
    const L = ctx.layer;
    el("div", { class: "st-layer", style: { background: "rgba(7,10,24,.55)" } }, L);
    // fieldtest/README.md, Sunday's buses: warns inside 2 min vs inside 90 s
    const groups = [
      { title: "False alarms", a: 141, b: 88, note: "over a third fewer", x: 300 },
      { title: "Bunches caught", a: 123, b: 122, note: "still 7 in 10", x: 1060 },
    ];
    const MAXV = 150;
    const H0 = 430;
    const base = 800;
    const tNinety = ctx.word("ninety");
    const tCut = ctx.word("cut");
    const tCatch = ctx.word("catches");
    const def = ctx.def("False alarm", "A warning for two buses that didn't arrive together.", ctx.word("false") - 0.2, { x: 660, y: 44, hold: 3.6 });
    const parts = groups.map((g, gi) => {
      const head = el("div", { class: "bw-cap", style: { color: "var(--text)", fontSize: "34px", fontFamily: "var(--font-display)", fontWeight: 700, letterSpacing: ".03em" } }, L, g.title);
      place(head, g.x, base - H0 - 190);
      const bars = [0, 1].map((k) => {
        const bar = el("div", { class: "st-abs", style: { width: "170px", borderRadius: "10px 10px 4px 4px", background: k ? "#e0902a" : "rgba(220,213,200,.55)" } }, L);
        const val = el("div", { class: "bw-big", style: { fontSize: "60px", width: "170px", textAlign: "center" } }, L, "0");
        const lab = el("div", { class: "bw-cap", style: { width: "200px", fontSize: "22px", textAlign: "center" } }, L, k ? "warns inside 90 seconds" : "warns inside 2 minutes");
        return { bar, val, lab, x: g.x + k * 230 };
      });
      const note = el("div", { class: "bw-pill " + (gi ? "seats" : "amber") }, L, g.note);
      return { g, bars, note, at: gi ? tCatch : tCut };
    });
    const push = el("div", { class: "st-layer" }, L);
    [...L.children].filter((c) => c !== push).slice(1).forEach((c) => push.appendChild(c));
    return (t) => {
      // a slow push in, so the picture never sits still between the beats
      push.style.transform = `scale(${tw(t, 0, ctx.dur, 1, 1.06, ease.lin)}) translateY(${tw(t, 0, ctx.dur, 0, -14, ease.lin)}px)`;
      def(t);
      parts.forEach(({ g, bars, note, at }, gi) => {
        bars.forEach(({ bar, val, lab, x }, k) => {
          const t0 = k === 0 ? ctx.line.start + 0.2 + gi * 0.3 : tNinety + gi * 0.3;
          const v = (k === 0 ? g.a : g.b) * ease.out(prog(t, t0, t0 + 1.1));
          const h = (v / MAXV) * H0;
          bar.style.height = `${h}px`;
          place(bar, x, base - h);
          val.textContent = String(Math.round(v));
          val.style.opacity = prog(t, t0, t0 + 0.3);
          place(val, x, base - h - 70);
          lab.style.opacity = prog(t, t0, t0 + 0.3);
          place(lab, x - 15, base + 16);
        });
        place(note, g.x + 250, base - H0 - 186 - show(note, t, at));
      });
    };
  });

  // --- 12: Close -----------------------------------------------------------------
  Stage.shot(12, (ctx) => {
    const L = ctx.layer;
    const road = street(L);
    const busA = bus(L, { num: "65", heads: 14, seed: 3 });
    const busB = bus(L, { num: "65", heads: 4, seed: 9 });
    const seats = pill(L, "seats", "Seats");
    const card = el("div", { class: "st-card st-label", style: { fontSize: "26px", fontFamily: "var(--font-ui)", borderColor: "#e0902a" } }, L,
      "Two buses, 40 s apart. Wait for the second: it has seats.");
    const tWhich = ctx.word("which");
    return (t) => {
      road(t);
      place(busA.g, keys(t, [[0, 1500], [ctx.dur, 2300]], ease.in), 696 + Math.sin(t * 9) * 1.6);
      const bx = keys(t, [[0, 520], [1.4, 700]], ease.out);
      place(busB.g, bx, 696 + Math.sin(t * 9 + 2) * 0.6);
      place(seats, bx + 140, 640 - show(seats, t, 0.3));
      card.style.opacity = prog(t, 0.5, 0.9);
      place(card, 560, 420 + Math.sin(t * 1.6) * 6 - (1 - ease.out(prog(t, 0.5, 0.9))) * 20);
      card.style.boxShadow = `0 0 ${20 + 18 * prog(t, tWhich - 0.2, tWhich + 0.3)}px rgba(224,144,42,.45)`;
    };
  });
})();
