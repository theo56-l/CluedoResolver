/* ===== Moteur : modèle de contraintes ===== */
// dom[c] : masque des lieux possibles ; cl : clauses (au moins un littéral [carte,masque] vrai) ; lo/hi : tailles par groupe (joueurs puis 3 catégories d'enveloppe)
function build(T) {
  const n = S.players.length,
    m = S.me,
    ALL = (1 << (n + 1)) - 1,
    dom = Array(21).fill(ALL),
    cl = [],
    lo = [],
    hi = [],
    b = Math.floor(18 / n),
    u = Math.ceil(18 / n),
    bit = (p) => 1 << p;
  NM.forEach((_, c) => (dom[c] &= S.own.includes(c) ? bit(m) : ~bit(m)));
  for (const k in S.facts) {
    const [c, p] = k.split("|");
    dom[c] &= S.facts[k] ? bit(p) : ~bit(p);
  }
  for (let p = 0; p < n; p++) {
    const z = p === m ? S.own.length : S.sizes[p];
    lo[p] = z || b;
    hi[p] = z || u;
  }
  for (let g = 0; g < 3; g++) lo[n + g] = hi[n + g] = 1;
  for (const t of T) {
    const a = pi(t.asker),
      c = t.c;
    if (
      t.type !== "missed" &&
      t.type !== "move" &&
      a >= 0 &&
      c.every((x) => x >= 0) &&
      t.resp
    ) {
      const r = t.resp === "none" ? -1 : pi(t.resp);
      // ordre de réponse : les joueurs avant le répondant ont passé ; le répondant détient au moins une carte
      for (let p = (a + 1) % n; p !== a; p = (p + 1) % n) {
        if (p === r) {
          cl.push(c.map((x) => [x, bit(p)]));
          if (t.shown >= 0) {
            if (c.includes(t.shown)) dom[t.shown] &= bit(p);
            else cl.push([]);
          }
          break;
        }
        c.forEach((x) => (dom[x] &= ~bit(p)));
      }
    }
    if (t.acc && t.acc.c.every((x) => x >= 0)) {
      const k = t.acc.c;
      if (t.acc.ok) k.forEach((x) => (dom[x] &= bit(n)));
      else cl.push(k.map((x) => [x, ALL ^ bit(n)]));
    }
  }
  return { n, dom, cl, lo, hi, cut: 0 };
}
// Recherche exhaustive (retour arrière) avec propagation : clauses à un seul littéral possible, groupes pleins, groupes « serrés » (juste assez de cartes candidates). Renvoie une répartition valide ou null ; M.cut=1 si la limite de nœuds est atteinte (indéterminé).
function solve(M, fix, lim, rnd) {
  const { n, cl, lo, hi } = M,
    loc = Array(21).fill(-1),
    G = n + 3,
    cnt = Array(G).fill(0),
    gp = (c, L) => (L < n ? L : n + cat(c));
  let nodes = 0;
  M.cut = 0;
  const d0 = M.dom.slice();
  for (const [c, mk] of fix || []) d0[c] &= mk;
  const prop = (dm) => {
    for (let ch = 1; ch;) {
      ch = 0;
      for (const q of cl) {
        let k = 0,
          u = null;
        for (const l of q) {
          const c = l[0];
          if (loc[c] < 0 ? dm[c] & l[1] : (l[1] >> loc[c]) & 1) {
            k++;
            u = l;
            if (loc[c] >= 0) break;
          }
        }
        if (!k) return 0;
        if (k === 1 && loc[u[0]] < 0 && dm[u[0]] & ~u[1]) {
          dm[u[0]] &= u[1];
          ch = 1;
        }
      }
      const po = Array(G).fill(0);
      let rem = 0,
        need = 0,
        room = 0;
      for (let c = 0; c < 21; c++)
        if (loc[c] < 0) {
          if (!dm[c]) return 0;
          rem++;
          let gm = 0;
          for (let L = 0; L <= n; L++)
            if ((dm[c] >> L) & 1) gm |= 1 << gp(c, L);
          for (let g = 0; g < G; g++) if ((gm >> g) & 1) po[g]++;
        }
      for (let g = 0; g < G; g++) {
        if (cnt[g] + po[g] < lo[g]) return 0;
        need += Math.max(0, lo[g] - cnt[g]);
        room += Math.min(hi[g] - cnt[g], po[g]);
      }
      if (need > rem || room < rem) return 0;
      for (let g = 0; g < G; g++) {
        const full = cnt[g] >= hi[g];
        if (!full && !(po[g] && cnt[g] + po[g] === lo[g])) continue;
        const gl = g < n ? 1 << g : 1 << n;
        for (let c = 0; c < 21; c++)
          if (loc[c] < 0)
            for (let L = 0; L <= n; L++)
              if ((dm[c] >> L) & 1 && gp(c, L) === g) {
                if (full) {
                  dm[c] &= ~(1 << L);
                  ch = 1;
                } else if (dm[c] & ~gl) {
                  dm[c] &= gl;
                  ch = 1;
                }
              }
      }
    }
    return 1;
  };
  const go = (d) => {
    if (++nodes > lim) {
      M.cut = 1;
      return 0;
    }
    const dm = d.slice();
    if (!prop(dm)) return 0;
    let c = -1,
      best = 99;
    for (let i = 0; i < 21; i++)
      if (loc[i] < 0) {
        let k = 0;
        for (let L = 0; L <= n; L++)
          if ((dm[i] >> L) & 1 && cnt[gp(i, L)] < hi[gp(i, L)]) k++;
        if (k < best) {
          best = k;
          c = i;
          if (k < 2) break;
        }
      }
    if (c < 0) return 1;
    if (!best) return 0;
    const Ls = [];
    for (let L = 0; L <= n; L++)
      if ((dm[c] >> L) & 1 && cnt[gp(c, L)] < hi[gp(c, L)]) Ls.push(L);
    if (rnd) Ls.sort(() => Math.random() - 0.5);
    for (const L of Ls) {
      const g = gp(c, L);
      loc[c] = L;
      cnt[g]++;
      if (go(dm)) return 1;
      if (M.cut) return 0;
      cnt[g]--;
      loc[c] = -1;
    }
    return 0;
  };
  return d0.some((d) => !d) ? null : go(d0) ? loc : null;
}
const solveR = (M, fix, lim) => {
  let x = solve(M, fix, lim);
  for (let i = 0; i < 4 && !x && M.cut; i++) x = solve(M, fix, lim, 1);
  return x;
};
const valid = (M, x) => {
  const { n, cl, lo, hi } = M,
    cnt = Array(n + 3).fill(0);
  for (let c = 0; c < 21; c++) {
    if (!((M.dom[c] >> x[c]) & 1)) return 0;
    cnt[x[c] < n ? x[c] : n + cat(c)]++;
  }
  return (
    cnt.every((v, g) => v >= lo[g] && v <= hi[g]) &&
    cl.every((q) => q.some(([c, mk]) => (mk >> x[c]) & 1))
  );
};
const env = (x, n) =>
  [0, 1, 2].map((k) => x.findIndex((L, c) => L === n && cat(c) === k));
function cfgIssues(n, sz, me, own) {
  const m = [],
    b = Math.floor(18 / n),
    u = Math.ceil(18 / n);
  let lo = 0,
    hi = 0;
  if (sz[me] && sz[me] !== own.length)
    m.push(
      `Tu as coché ${own.length} carte(s) alors que ta main est indiquée à ${sz[me]}.`,
    );
  for (let p = 0; p < n; p++) {
    const z = p === me ? own.length : sz[p];
    lo += z || b;
    hi += z || u;
  }
  if (lo > 18 || hi < 18)
    m.push(
      `Les tailles de mains donnent entre ${lo} et ${hi} cartes, or il y en a 18 à répartir (21 moins les 3 de l'enveloppe) : vérifie les nombres de cartes saisis${own.length ? " et tes cartes cochées" : ""}.`,
    );
  return m;
}
// Localise l'incohérence : configuration, puis premier tour fautif, puis tours avec lesquels il est en conflit
function explain() {
  const m = cfgIssues(S.players.length, S.sizes, S.me, S.own);
  if (m.length) return m;
  const f = (T) => {
      const M = build(T);
      return solveR(M, null, 3e4) ? 1 : M.cut ? 2 : 0;
    },
    T = S.turns;
  if (f([]) === 0)
    return [
      "Contradiction dès la configuration : tes cartes, les tailles de mains ou les faits manuels (⊕/⊖) sont incompatibles.",
    ];
  for (let t = 1; t <= T.length; t++) {
    const r = f(T.slice(0, t));
    if (r === 1) continue;
    const lab = `Tour ${t} (${sum(T[t - 1], t - 1).replace(/^Tour \d+ · /, "")})`,
      unsure = r === 2 ? " Calcul non conclu : résultat incertain." : "";
    if (f([T[t - 1]]) === 0)
      return [
        `${lab} : incompatible avec ta configuration (tes cartes, les tailles de mains ou les faits manuels).${unsure}`,
      ];
    const who = [];
    for (let j = 0; j < t - 1; j++)
      if (f(T.slice(0, t).filter((_, i) => i !== j)) === 1) who.push(j + 1);
    return [
      `${lab} : contradiction${who.length ? " avec le(s) tour(s) " + who.join(", ") : " issue d'une combinaison de plusieurs tours précédents"}.${unsure}`,
    ];
  }
  return [];
}
// Dénombrement EXACT : ma main étant connue, chaque contrainte ne porte que sur une main adverse ou sur l'enveloppe.
// Programmation dynamique sur les ensembles de cartes ; une carte vue pèse 1/(nombre de cartes demandées détenues).
async function analyze(pg = () => 0, a = 0, b = 1) {
  const v = ver,
    M = build(S.turns),
    { n, dom, cl, lo, hi } = M,
    me = S.me,
    sc = (f) => pg(a + (b - a) * f),
    bad = () => {
      R = { bad: 1, msgs: explain(), ver: v };
    };
  if (!solveR(M, null, 5e4) && !M.cut) return bad();
  const U = NM.map((_, c) => c).filter((c) => !S.own.includes(c)),
    SZ = 1 << U.length,
    bits = (cs) =>
      cs.reduce((m, c) => (U.includes(c) ? m | (1 << U.indexOf(c)) : m), 0),
    pop = (x) => {
      let k = 0;
      for (; x; x &= x - 1) k++;
      return k;
    },
    q = Array.from({ length: n - 1 }, (_, i) => (me + i + 1) % n),
    K = q.length,
    seen = S.turns.filter(
      (t) =>
        t.type !== "missed" &&
        t.type !== "move" &&
        pi(t.asker) === me &&
        t.shown >= 0 &&
        t.resp &&
        t.resp !== "none" &&
        t.c.every((x) => x >= 0),
    );
  const H = q.map((p) => {
    const no = bits(U.filter((c) => !((dom[c] >> p) & 1))),
      must = bits(U.filter((c) => dom[c] === 1 << p)),
      any = cl
        .filter((k) => k.length && k.every((l) => l[1] === 1 << p))
        .map((k) => bits(k.map((l) => l[0]))),
      see = seen.filter((t) => pi(t.resp) === p).map((t) => bits(t.c)),
      out = [];
    for (let h = 0; h < SZ; h++) {
      if (h & no || (h & must) !== must) continue;
      const z = pop(h);
      if (z < lo[p] || z > hi[p] || any.some((m) => !(h & m))) continue;
      out.push([h, see.reduce((w, m) => w / pop(h & m), 1)]);
    }
    return out;
  });
  const wrong = cl.filter((k) => k.length && k[0][1] === (1 << n) - 1),
    E = [];
  for (let s = 0; s < 6; s++)
    for (let w = 6; w < 12; w++)
      for (let r = 12; r < 21; r++) {
        const t = [s, w, r];
        if (
          t.every((c) => (dom[c] >> n) & 1) &&
          !wrong.some((k) => k.every((l) => t.includes(l[0])))
        )
          E.push({ t, rem: (SZ - 1) ^ bits(t) });
      }
  const B = [];
  B[K] = new Float64Array(SZ);
  B[K][0] = 1;
  for (let k = K - 1; k > 0; k--) {
    await sc((0.6 * (K - k)) / K);
    const T = (B[k] = new Float64Array(SZ));
    for (let m = 0; m < SZ; m++) {
      const x = B[k + 1][m];
      if (x) for (const [h, w] of H[k]) if (!(h & m)) T[h | m] += w * x;
    }
  }
  const ways = (k, m) =>
      H[k].map(([h, w]) => ((h & m) === h ? w * B[k + 1][m ^ h] : 0)),
    sum = (l) => l.reduce((x, y) => x + y, 0);
  E.forEach((e) => (e.v = sum(ways(0, e.rem))));
  const EE = E.filter((e) => e.v > 0),
    EP = EE.map((e) => e.v),
    tot = sum(EP);
  if (!tot) return bad();
  const P = NM.map(() => Array(n + 1).fill(0));
  S.own.forEach((c) => (P[c][me] = 1));
  EE.forEach((e) => e.t.forEach((c) => (P[c][n] += e.v / tot)));
  let F = new Map();
  EE.forEach((e) => F.set(e.rem, (F.get(e.rem) || 0) + 1));
  for (let k = 0; k < K; k++) {
    await sc(0.6 + (0.3 * k) / K);
    const nx = new Map(),
      g = new Float64Array(H[k].length);
    for (const [m, f] of F)
      for (let i = 0; i < H[k].length; i++) {
        const [h, w] = H[k][i];
        if ((h & m) !== h) continue;
        const x = B[k + 1][m ^ h];
        if (!x) continue;
        g[i] += f * w * x;
        nx.set(m ^ h, (nx.get(m ^ h) || 0) + f * w);
      }
    H[k].forEach(([h], i) =>
      U.forEach((c, j) => {
        if ((h >> j) & 1) P[c][q[k]] += g[i] / tot;
      }),
    );
    F = nx;
  }
  // Tirages indépendants selon la loi exacte, pour évaluer les suggestions
  const pick = (l, s) => {
      let x = Math.random() * s,
        i = 0;
      while (i < l.length - 1 && (x -= l[i]) >= 0) i++;
      return i;
    },
    memo = new Map(),
    W = [];
  for (let s = 0; s < 500; s++) {
    const e = EE[pick(EP, tot)],
      x = Array(21).fill(me);
    e.t.forEach((c) => (x[c] = n));
    let m = e.rem;
    for (let k = 0; k < K; k++) {
      let d = memo.get(k * SZ + m);
      if (!d) {
        const l = ways(k, m);
        memo.set(k * SZ + m, (d = [l, sum(l)]));
      }
      const h = H[k][pick(d[0], d[1])][0];
      U.forEach((c, j) => {
        if ((h >> j) & 1) x[c] = q[k];
      });
      m ^= h;
    }
    W.push(x);
  }
  R = {
    M,
    n,
    W,
    F: P.map((r) => r.reduce((m, p, L) => (p > 0 ? m | (1 << L) : m), 0)),
    EV: EE.map((e) => e.t),
    un: 0,
    P,
    ver: v,
    exact: true,
    EP,
    tot,
  };
}
// Accuser ou enquêter : certain (exact) si une seule enveloppe reste ; sinon enveloppe la plus probable (estimation)
function decide() {
  const { EV, un, W, n } = R;
  if (R.EP) {
    let b = 0;
    R.EP.forEach((v, i) => {
      if (v > R.EP[b]) b = i;
    });
    return { cert: EV.length === 1, t: EV[b], p: R.EP[b] / R.tot };
  }
  const m = new Map();
  W.forEach((x) => {
    const k = env(x, n).join();
    m.set(k, (m.get(k) || 0) + 1);
  });
  const [k, v] = [...m].sort((a, b) => b[1] - a[1])[0],
    cert = EV.length === 1 && !un;
  return {
    cert,
    t: cert ? EV[0] : k.split(",").map(Number),
    p: cert ? 1 : v / W.length,
  };
}
// Suggestion : gain d'information = information mutuelle entre le monde (ou l'enveloppe) et la réponse observée. Hypothèse : un joueur qui détient plusieurs cartes en montre une au hasard.
async function advise(mode, target, pg = () => 0, a = 0) {
  const AR = S.turns[S.idx]?.rooms || [],
    W = R.W.slice(0, 400),
    N = W.length,
    n = R.n,
    me = S.me,
    seq = [],
    EN = W.map((x) => env(x, n));
  for (let p = (me + 1) % n; p !== me; p = (p + 1) % n) seq.push(p);
  const key = [
      (e) => e[0],
      (e) => e[1],
      (e) => e[2],
      (e) => (e[0] * 21 + e[1]) * 21 + e[2],
    ],
    H = (m) => -[...m.values()].reduce((s, v) => s + v * Math.log2(v), 0),
    ME = key.map((f) => {
      const m = new Map();
      EN.forEach((e) => m.set(f(e), (m.get(f(e)) || 0) + 1 / N));
      return m;
    }),
    out = [];
  for (let s = 0; s < 6; s++) {
    await pg(a + ((1 - a) * s) / 6);
    for (let w = 6; w < 12; w++)
      for (let r = 12; r < 21; r++) {
        if (AR.length && !AR.includes(r)) continue;
        const t = [s, w, r];
        if (
          (mode === "confirm" && !t.includes(+target)) ||
          (mode === "bluff" && !t.some((c) => S.own.includes(c)))
        )
          continue;
        const Po = new Map(),
          J = key.map(() => new Map());
        let hc = 0;
        W.forEach((x, i) => {
          let os = [[999, 1]];
          for (const p of seq) {
            const h = t.filter((c) => x[c] === p);
            if (h.length) {
              os = h.map((c) => [p * 32 + c, 1 / h.length]);
              hc += Math.log2(h.length);
              break;
            }
          }
          for (const [o, pr] of os) {
            Po.set(o, (Po.get(o) || 0) + pr / N);
            key.forEach((f, k) => {
              const q = o * 1e4 + f(EN[i]);
              J[k].set(q, (J[k].get(q) || 0) + pr / N);
            });
          }
        });
        const G = Math.max(0, H(Po) - hc / N),
          I = J.map((m, k) =>
            Math.max(
              0,
              [...m].reduce(
                (a, [q, v]) =>
                  a +
                  v *
                    Math.log2(
                      v / (Po.get(Math.floor(q / 1e4)) * ME[k].get(q % 1e4)),
                    ),
                0,
              ),
            ),
          );
        out.push({ t, G, I, Po });
      }
  }
  const sc = (o) =>
    mode === "s"
      ? o.I[0]
      : mode === "w"
        ? o.I[1]
        : mode === "r"
          ? o.I[2]
          : mode === "auto"
            ? o.I[3]
            : o.G;
  out.sort((a, b) => sc(b) - sc(a) || b.I[3] - a.I[3]);
  return { top: out.slice(0, 5), H3: H(ME[3]), N };
}
// Exécution asynchrone avec barre de progression et durée estimée (affichée au-delà de 150 ms). Un nouveau calcul annule l'ancien.
let job = 0,
  lastMs = 500,
  AC = {};
async function run(label, fn) {
  const id = ++job,
    s = performance.now();
  let last = s;
  const P = async (f) => {
    if (id !== job) throw 0;
    const now = performance.now();
    if (now - last < 40) return;
    last = now;
    const el = now - s;
    if (el > 150) {
      $("calc").classList.remove("hidden");
      $("calcBar").value = f * 100;
      const eta = f > 0.08 ? el / f - el : Math.max(lastMs - el, 100);
      $("calcTxt").textContent =
        `${label}… ${Math.round(f * 100)} % · ≈ ${(eta / 1000).toFixed(1)} s restantes`;
    }
    await new Promise((r) => setTimeout(r));
  };
  try {
    const v = await fn(P);
    lastMs = (lastMs + performance.now() - s) / 2;
    return v;
  } catch (e) {
    if (e !== 0) throw e;
  } finally {
    if (id === job) $("calc").classList.add("hidden");
  }
}
const advKey = () =>
  ver +
  "|" +
  $("mode").value +
  "|" +
  $("target").value +
  "|" +
  (S.turns[S.idx]?.rooms || []).join();
async function compute(adv) {
  const key = advKey(),
    m = $("mode").value,
    tg = $("target").value;
  if (R && R.ver === ver && (!adv || R.bad || AC.key === key || decide().cert))
    return;
  await run(adv ? "Calcul des hypothèses" : "Analyse", async (pg) => {
    if (!R || R.ver !== ver) await analyze(pg, 0, adv ? 0.55 : 1);
    if (adv && R.ver === ver && !R.bad && !decide().cert)
      AC = { key, res: await advise(m, tg, pg, 0.55) };
  });
}
