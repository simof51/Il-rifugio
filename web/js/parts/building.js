// Costruzione del rifugio (parte di game.js): pavimenti, muri alti (si fanno trasparenti vicino all'omino), stanze con due letti e bagno,
// corridoio, mensa con i tavoli, sala cinema, locale caldaia/cucina, sgabuzzino.
(function (R) {
  'use strict';
  const TOWELS = [0xff6b6b, 0x4fa3ff, 0xffd23a, 0x4cd964, 0xff9a2a, 0xc084fc];

  (R.parts = R.parts || {}).building = function (G) {
    const { T, scene, B, mats, PL, L, cols, RES } = G;
    // senza un gruppo indicato, i pezzi si segnano come fissi (poi si fondono)
    const mark = (o, p) => { if (!p) o.userData.build = true; return o; };
    const box = (w, h, d, m, x, y, z, p, r) => mark(G.box(w, h, d, m, x, y, z, p, r), p), cyl = (a, b, h, m, x, y, z, p, s) => mark(G.cyl(a, b, h, m, x, y, z, p, s), p), ball = (r, m, x, y, z, p, a, b) => mark(G.ball(r, m, x, y, z, p, a, b), p);
    const STYLE = PL.style || 'alpine';
    const wallM = PL.walls != null ? B.tint(PL.walls) : mats.wood, trimM = PL.trim != null ? B.tint(PL.trim) : mats.plank;
    const floorM = PL.floor != null ? B.tint(PL.floor) : mats.plank, rugM = PL.rug != null ? B.tint(PL.rug) : mats.red;
    const corrM = B.tint(0x6b4a33), tileM = B.tint(0xd8eef2), porcM = mats.white, porc = mats.white, rod = B.tint(0xc9962e);
    const TALL = 2.6, TH = 0.22; // tutti i muri sono alti uguale
    // Muri: materiali propri che diventano mezzi trasparenti (a puntini) solo vicino all'omino, quando lo coprirebbero (solo muri orizzontali, e solo se l'omino è dietro).
    // Niente oggetti in più da disegnare: il buco lo fa il disegno del muro stesso.
    const wallU = { value: new T.Vector3(0, 0, 1e5) }; // x, forza, z dell'omino
    const seeThrough = m => {
      m.onBeforeCompile = sh => {
        sh.uniforms.uPl = wallU;
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uPl;\nvarying vec3 vWp;')
          .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
          { float dz = vWp.z - uPl.z;
            float k = uPl.y * (1.0 - smoothstep(0.6, 1.0, abs(vWp.x - uPl.x))) * smoothstep(0.0, 0.5, dz) * (1.0 - smoothstep(2.0, 2.6, dz));
            float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
            if (n < k * 0.65) discard; }`);
      };
      return m;
    };
    const wallW = seeThrough(wallM.clone()), trimW = seeThrough(trimM.clone());
    const glassM = new T.MeshBasicMaterial({ color: 0xbfe6ff });
    // Decorazioni sul muro in fondo alla stanza (quel muro dà su un'altra stanza, non sull'esterno: niente finestre): quadri e lampade da muro.
    const bulbM = new T.MeshBasicMaterial({ color: 0xffe9a8 }), PAINT = [[0x9bd0ff, 0x4f9a5a], [0xffc58a, 0x8a5aa8], [0xa6e3c1, 0x3d7bd0], [0xf5a3b8, 0x6b8f4e]];
    function decor_(x, z, k, g) {
      if (k % 2 === 0) { // quadro con cornice: cielo, collina e un picco
        const pc = PAINT[(k >> 1) % PAINT.length];
        slab(1.0, 0.72, 0.05, rod, x, 1.45, z, g);
        slab(0.88, 0.6, 0.05, B.tint(pc[0]), x, 1.45, z + 0.012, g);
        slab(0.88, 0.22, 0.05, B.tint(pc[1]), x, 1.27, z + 0.025, g);
        slab(0.24, 0.3, 0.05, porc, x + 0.18, 1.5, z + 0.025, g);
      } else { // due lampade da muro con paralume
        [-0.55, 0.55].forEach(dx => {
          slab(0.16, 0.3, 0.05, trimM, x + dx, 1.55, z, g);
          slab(0.2, 0.14, 0.14, bulbM, x + dx, 1.62, z + 0.1, g);
          slab(0.26, 0.05, 0.18, rod, x + dx, 1.73, z + 0.1, g);
        });
        slab(0.5, 0.4, 0.05, B.tint(0xe8d8bc), x, 1.5, z, g); // targa in mezzo
      }
    }

    // Muro lungo x o lungo z (con ostacolo). Restituisce la mesh e l'ostacolo.
    function wall(x0, z0, x1, z1, h, parent, noCol) {
      parent = parent || fixed;
      const w = Math.max(TH, x1 - x0), d = Math.max(TH, z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      const hz = w > d; // solo i muri orizzontali (lungo x, davanti/dietro) si fanno trasparenti; quelli verticali restano pieni
      const m = slab(w, h, d, hz ? wallW : wallM, cx, h / 2 + 0.05, cz, parent);
      slab(w + 0.05, 0.08, d + 0.05, hz ? trimW : trimM, cx, h + 0.08, cz, parent);
      const c = [cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2];
      if (!noCol) cols.push(c);
      return { m, c };
    }
    // Muro lungo z con una porta (apertura larga "gap" attorno a doorZ).
    function doorWallZ(x, z0, z1, doorZ, gap, h, parent) {
      parent = parent || fixed;
      const out = [];
      if (doorZ - gap / 2 > z0 + 0.05) out.push(() => wall(x - TH / 2, z0, x + TH / 2, doorZ - gap / 2, h, parent));
      if (z1 > doorZ + gap / 2 + 0.05) out.push(() => wall(x - TH / 2, doorZ + gap / 2, x + TH / 2, z1, h, parent));
      out.forEach(f => f());
      [-gap / 2, gap / 2].forEach(dz => box(0.28, h + 0.25, 0.14, trimM, x, h / 2 + 0.1, doorZ + dz, parent, 0.02)); // stipiti
    }
    const floor = (x0, x1, z0, z1, m, parent, y) => { const f = slab(x1 - x0, 0.1, z1 - z0, m, (x0 + x1) / 2, y || 0.05, (z0 + z1) / 2, parent || fixed); f.castShadow = false; return f; };
    const group = vis => { const g = new T.Group(); g.visible = vis !== false; scene.add(g); return g; };

    // Le parti fisse stanno nel gruppo "fixed" e alla fine si fondono per materiale.
    const fixed = new T.Group(); scene.add(fixed);
    // scatole a spigoli vivi per muri e pavimenti: 12 triangoli invece di 300
    const slab = (w, h, d, m, x, y, z, p) => { const o = new T.Mesh(B.cached(`sl${w.toFixed(2)}_${h.toFixed(2)}_${d.toFixed(2)}`, () => new T.BoxGeometry(w, h, d)), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };

    // --- corridoio centrale e ingresso ------------------------------------
    // il tratto tra mensa e cinema c'è sempre; quello fra le stanze si allunga di una fila a ogni ampliamento
    floor(-L.HW, L.HW, -23, L.Z0, corrM, null, 0.055);
    floor(-4.5, 4.5, L.boiler.z0, L.boiler.z1, B.tint(0x9aa1ab), null, 0.05);
    [-L.HW, L.HW].forEach(x => cyl(0.09, 0.1, 2.2, trimM, x, 1.1, L.boiler.z0, null, 8)); box(L.HW * 2 + 0.4, 0.3, 0.2, trimM, 0, 2.25, L.boiler.z0, null, 0.04); // arco d'ingresso, verso strada e reception

    // --- locale caldaia / cucina ------------------------------------------
    const bz0 = L.boiler.z0, bz1 = L.boiler.z1, closetLeft = L.closet.x1 < 0;
    wall(-4.5, bz0 - TH / 2, -L.HW, bz0 + TH / 2, TALL); wall(L.HW, bz0 - TH / 2, 4.5, bz0 + TH / 2, TALL);
    wall(-4.5, bz1 - TH / 2, -L.HW, bz1 + TH / 2, TALL); wall(L.HW, bz1 - TH / 2, 4.5, bz1 + TH / 2, TALL);
    if (closetLeft) { wall(4.5 - TH / 2, bz0, 4.5 + TH / 2, bz1, TALL); doorWallZ(-4.5, bz0, bz1, -25.6, 1.9, TALL); }
    else { wall(-4.5 - TH / 2, bz0, -4.5 + TH / 2, bz1, TALL); doorWallZ(4.5, bz0, bz1, -25.6, 1.9, TALL); }
    const [fx, fz] = L.boiler.fire, winter = RES.kind === 'wood';
    let flame, fireY = 1.2;
    if (winter) { // caldaia: corpo di ghisa con sportello e tubo (solo d'inverno)
      cyl(0.85, 0.95, 1.5, mats.dark, fx, 0.8, fz, null, 18); cyl(0.9, 0.9, 0.12, mats.steel, fx, 1.58, fz, null, 18);
      cyl(0.18, 0.18, 1.6, mats.steel, fx, 2.4, fz - 0.4, null, 10); box(0.8, 0.6, 0.2, B.tint(0x5a3320), fx, 0.7, fz + 0.9, null, 0.05); fireY = 0.65;
      cols.push([fx - 1.15, fx + 1.15, fz - 0.8, fz + 0.9]);
    } else { // nelle altre stagioni il raccolto va nella dispensa della mensa: scaffali con ceste del raccolto
      const [px, pz] = L.pantry.pos, food = B.tint(RES.cols[0]), food2 = B.tint(RES.cols[1]);
      [0.45, 1.05, 1.65].forEach(y => box(1.7, 0.08, 0.6, mats.plank, px, y, pz, null, 0.02));
      [-0.85, 0.85].forEach(dx => box(0.08, 1.8, 0.6, mats.wood, px + dx, 0.9, pz, null, 0.02));
      for (let i = 0; i < 8; i++) { const x = px - 0.6 + (i % 4) * 0.4, y = i < 4 ? 0.65 : 1.25; box(0.32, 0.18, 0.4, mats.wood, x, y - 0.06, pz, null, 0.03); ball(0.14, i % 2 ? food : food2, x, y + 0.08, pz, null, 8, 6); }
      cols.push([px - 0.9, px + 0.9, pz - 0.35, pz + 0.35]);
    }
    flame = new T.Mesh(new T.ConeGeometry(0.3, 0.65, 14), mats.flame); flame.position.set(fx, fireY, fz + 1.05); flame.visible = false; scene.add(flame);
    // tappeto dove si consegna
    floor(L.boiler.feed[0] - 0.9, L.boiler.feed[0] + 0.9, L.boiler.feed[1] - 0.7, L.boiler.feed[1] + 0.7, B.tint(0xffd23a), null, 0.14);

    // --- sgabuzzino --------------------------------------------------------
    const C = L.closet;
    floor(C.x0, C.x1, C.z0, C.z1, B.tint(0xcdb489), null, 0.05);
    wall(C.x0, C.z0 - TH / 2, C.x1, C.z0 + TH / 2, TALL); wall(C.x0, C.z1 - TH / 2, C.x1, C.z1 + TH / 2, TALL);
    const outerX = closetLeft ? C.x0 : C.x1; wall(outerX - TH / 2, C.z0, outerX + TH / 2, C.z1, TALL);
    const [sx, sz] = C.shelf;
    [0.35, 0.95, 1.55].forEach(y => box(1.6, 0.08, 0.6, mats.plank, sx, y, sz, null, 0.02));
    [-0.8, 0.8].forEach(dx => box(0.08, 1.7, 0.6, mats.wood, sx + dx, 0.85, sz, null, 0.02));
    for (let i = 0; i < 5; i++) { box(0.2, 0.16, 0.3, B.tint(i % 2 ? 0xff9bb5 : 0x9be7c4), sx - 0.6 + i * 0.3, 1.09, sz, null, 0.05); cyl(0.13, 0.13, 0.22, porcM, sx - 0.6 + i * 0.3, 1.7, sz, null, 10); }
    cols.push([sx - 0.85, sx + 0.85, sz - 0.35, sz + 0.35]);
    floor(C.pick[0] - 0.7, C.pick[0] + 0.7, C.pick[1] - 0.55, C.pick[1] + 0.55, B.tint(0x4fa3ff), null, 0.1);

    // --- stanze ------------------------------------------------------------
    const rooms = L.rooms.map(def => {
      const g = group(false), ghost = G.box(L.ROOM_W - 0.2, 0.05, L.ROOM_D - 0.2, mats.ghost, def.cx, 0.03, (def.z0 + def.z1) / 2, null, 0.02); ghost.castShadow = false;
      ghost.visible = def.row === 0;
      return { i: def.k, def, cx: def.cx, g, ghost, open: false, soap: 4, paper: 4, beds: def.beds.map(b => ({ x: b.x, z: b.z, guest: null })) };
    });
    function openRoom(r) {
      if (r.open) return;
      r.open = true; r.g.visible = true; r.ghost.visible = false;
      const d = r.def, g = r.g, s = d.side, ax = x => s * x, outer = ax(L.HW + L.ROOM_W);
      floor(d.x0, d.x1, d.z0, d.z1, floorM, g, 0.06);
      wall(d.x0, d.z0 - TH / 2, d.x1, d.z0 + TH / 2, TALL, g); wall(d.x0, d.z1 - TH / 2, d.x1, d.z1 + TH / 2, TALL, g);
      wall(outer - TH / 2, d.z0, outer + TH / 2, d.z1, TALL, g);
      doorWallZ(d.doorX, d.z0, d.z1, d.doorZ, 1.9, TALL, g);
      // finestra sul muro esterno
      box(0.1, 0.75, 1.3, glassM, outer - s * 0.12, 1.35, d.z0 + 1.4, g, 0.02);
      r.beds.forEach((b, k) => decor_(b.x, d.z0 + TH / 2 + 0.03, d.k + k, g)); // solo decorazioni: le finestre stanno sul muro esterno
      // due letti con testata a nord e comodino
      r.beds.forEach((b, k) => {
        box(1.1, 0.4, 2.1, mats.bed, b.x, 0.35, b.z, g); box(1.12, 0.1, 1.3, B.tint(TOWELS[(d.k * 2 + k) % TOWELS.length]), b.x, 0.57, b.z + 0.4, g);
        box(0.8, 0.14, 0.45, porcM, b.x, 0.61, b.z - 0.75, g); box(1.2, 0.7, 0.12, trimM, b.x, 0.42, b.z - 1.0, g, 0.04);
        cols.push([b.x - 0.55, b.x + 0.55, b.z - 1.1, b.z + 1.05]);
      });
      box(1.4, 0.03, 0.9, rugM, ax(3.0), 0.125, d.z0 + 3.4, g, 0.01);
      // bagno nell'angolo in basso verso l'esterno: pavimento a piastrelle, water, lavandino, muretti
      const bx0 = Math.min(ax(5.5), outer), bx1 = Math.max(ax(5.5), outer);
      floor(bx0, bx1, d.z0 + 2.9, d.z1, tileM, g, 0.1);
      wall(bx0, d.z0 + 2.8, bx1, d.z0 + 2.95, 0.6, g);
      const tx = ax(7.1);
      cyl(0.22, 0.18, 0.4, porcM, tx, 0.35, d.z0 + 4.35, g, 14); box(0.18, 0.55, 0.45, porcM, ax(7.45), 0.55, d.z0 + 4.35, g, 0.05); // water
      box(0.6, 0.12, 0.45, porcM, tx, 0.75, d.z0 + 3.35, g, 0.05); cyl(0.07, 0.09, 0.6, porcM, ax(7.25), 0.4, d.z0 + 3.35, g, 8);   // lavandino
      box(0.08, 0.5, 0.55, B.tint(0x9bd8ff), ax(7.55), 1.15, d.z0 + 3.35, g, 0.02);                                              // specchio
      cols.push([tx - 0.4, tx + 0.4, d.z0 + 3.1, d.z0 + 4.65]);
      B.bake(g);
    }

    // --- ampliamenti: corridoio e muro in fondo -------------------------------
    // Le due stanze dell'ultima fila condividono il muro in basso, che passa anche davanti al corridoio e lo chiude.
    const segments = [];
    for (let k = 0; k < L.ROWS; k++) {
      const g = group(k === 0), z0 = L.Z0 + k * L.ROOM_D;
      floor(-L.HW, L.HW, z0, z0 + L.ROOM_D, corrM, g, 0.055);
      B.bake(g); segments.push(g);
    }
    const endG = group(true), half = L.HW + L.ROOM_W, endCol = [-half, half, 0, 0];
    slab(half * 2 + 0.3, TALL + 0.03, TH + 0.06, wallW, 0, TALL / 2 + 0.06, 0, endG);
    slab(half * 2 + 0.36, 0.09, TH + 0.12, trimW, 0, TALL + 0.11, 0, endG);
    cols.push(endCol);
    const wing = { rows: 1, end: 0 };
    function expand(n) {
      wing.rows = Math.max(wing.rows, Math.min(L.ROWS, n + 1));
      wing.end = L.Z0 + wing.rows * L.ROOM_D;
      endG.position.z = wing.end; endCol[2] = wing.end - TH / 2; endCol[3] = wing.end + TH / 2;
      segments.forEach((g, k) => { g.visible = k < wing.rows; });
      rooms.forEach(r => { r.ghost.visible = !r.open && r.def.row < wing.rows; });
    }
    expand(0);

    // --- mensa --------------------------------------------------------------
    const M = L.mensa, mensa = { g: group(false), ghost: null, open: false };
    mensa.ghost = G.box(M.x1 - M.x0 - 0.2, 0.05, 7.8, mats.ghost, (M.x0 + M.x1) / 2, 0.03, (M.z0 + M.z1) / 2, null, 0.02); mensa.ghost.castShadow = false;
    function openMensa() {
      if (mensa.open) return;
      mensa.open = true; mensa.g.visible = true; mensa.ghost.visible = false;
      const g = mensa.g, outer = L.m > 0 ? M.x0 : M.x1;
      floor(M.x0, M.x1, M.z0, M.z1, B.tint(0xf2dcae), g, 0.06);
      wall(M.x0, M.z0 - TH / 2, M.x1, M.z0 + TH / 2, TALL, g); wall(M.x0, M.z1 - TH / 2, M.x1, M.z1 + TH / 2, TALL, g);
      wall(outer - TH / 2, M.z0, outer + TH / 2, M.z1, TALL, g); doorWallZ(M.doorX, M.z0, M.z1, M.doorZ, 2.2, TALL, g);
      const done = {};
      L.seats.forEach(s => {
        const key = s.tx + ':' + s.z;
        if (!done[key]) {
          done[key] = 1;
          cyl(0.55, 0.55, 0.07, B.tint(TOWELS[Object.keys(done).length % TOWELS.length]), s.tx, 0.7, s.z, g, 18); cyl(0.07, 0.07, 0.65, mats.dark, s.tx, 0.36, s.z, g, 8);
          cols.push([s.tx - 0.45, s.tx + 0.45, s.z - 0.45, s.z + 0.45]);
        }
        box(0.42, 0.08, 0.42, mats.wood, s.x, 0.42, s.z, g, 0.02); box(0.08, 0.45, 0.42, mats.wood, s.x + (s.x < s.tx ? -0.2 : 0.2), 0.68, s.z, g, 0.02);
      });
      B.bake(g);
    }

    // --- sala cinema ---------------------------------------------------------
    const CI = L.cinema, cinema = { g: group(false), ghost: null, open: false, screen: null };
    cinema.ghost = G.box(CI.x1 - CI.x0 - 0.2, 0.05, 7.8, mats.ghost, (CI.x0 + CI.x1) / 2, 0.03, (CI.z0 + CI.z1) / 2, null, 0.02); cinema.ghost.castShadow = false;
    function openCinema() {
      if (cinema.open) return;
      cinema.open = true; cinema.g.visible = true; cinema.ghost.visible = false;
      const g = cinema.g, outer = L.m > 0 ? CI.x1 : CI.x0;
      floor(CI.x0, CI.x1, CI.z0, CI.z1, B.tint(0x4a3a5c), g, 0.06);
      wall(CI.x0, CI.z0 - TH / 2, CI.x1, CI.z0 + TH / 2, TALL, g); wall(CI.x0, CI.z1 - TH / 2, CI.x1, CI.z1 + TH / 2, TALL, g);
      wall(outer - TH / 2, CI.z0, outer + TH / 2, CI.z1, TALL, g); doorWallZ(CI.doorX, CI.z0, CI.z1, CI.doorZ, 2.2, TALL, g);
      box(6.4, 2.2, 0.18, mats.dark, CI.cx, 1.8, CI.z0 + 0.25, g, 0.04);
      cinema.screen = new T.Mesh(new T.PlaneGeometry(6.0, 1.85), new T.MeshBasicMaterial({ color: 0x9fd3ff })); cinema.screen.position.set(CI.cx, 1.8, CI.z0 + 0.36); g.add(cinema.screen);
      L.chairs.forEach(c => { box(0.8, 0.25, 0.65, B.tint(0xc23b5a), c.x, 0.3, c.z, g, 0.08); box(0.8, 0.55, 0.16, B.tint(0xc23b5a), c.x, 0.65, c.z + 0.34, g, 0.07); });
      B.bake(g);
    }

    // tutto ciò che non è in un gruppo (caldaia, sgabuzzino, arco) si sposta nel gruppo fisso e si fonde
    scene.children.slice().forEach(o => { if (o.isMesh && o.userData.build) fixed.add(o); });
    B.bake(fixed);

    return { glass: glassM, seeThrough(p) { wallU.value.set(p.x, 1, p.z); }, rooms, openRoom, expand, wing, mensa, openMensa, cinema, openCinema, flame, fireY };
  };
})(window.Rifugio);
