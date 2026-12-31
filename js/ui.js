/* ===== Interface ===== */
function sel(id, items, ph, val) {
  $(id).innerHTML =
    `<option value="">${ph}</option>` +
    items.map(([v, l]) => `<option value="${E(v)}">${E(l)}</option>`).join("");
  $(id).value = val ?? "";
}
const cardOpts = (a, b) => NM.map((n, i) => [i, n]).slice(a, b);
function cardPicker(id, selected, change) {
  const root = $(id);
  root.innerHTML = "";
  for (const [g, a, b] of GR) {
    const d = document.createElement("div");
    d.innerHTML = `<h3>${g}s</h3><div class="cards">${NM.map((n, c) => (c >= a && c < b ? `<label><input type="checkbox" value="${c}" ${selected.includes(c) ? "checked" : ""}>${E(n)}</label>` : "")).join("")}</div>`;
    d.querySelectorAll("input").forEach(
      (x) => (x.onchange = () => change(+x.value, x.checked)),
    );
    root.append(d);
  }
}
const setOwn = (c, on) => {
  S.own = on ? [...new Set([...S.own, c])] : S.own.filter((x) => x !== c);
};
function buildNames() {
  const n = +$("count").value,
    r = $("names"),
    old = [...r.children].map((d) => [
      d.children[0].value,
      d.children[1].value,
    ]),
    me = r.querySelector("input[type=radio]:checked")?.value || 0;
  r.innerHTML = "";
  for (let i = 0; i < n; i++) {
    const d = document.createElement("div");
    d.className = "row";
    d.innerHTML = `<input value="${E(old[i]?.[0] || (i ? "Joueur " + (i + 1) : "Moi"))}"><input type="number" min="1" max="18" placeholder="cartes ?" value=""><label><input type="radio" name="me" value="${i}" ${i == me ? "checked" : ""}> Moi</label>`;
    r.append(d);
  }
}
const nextAsker = () => {
  const L = S.turns[S.turns.length - 1],
    el = elim(S.turns.length),
    k = S.players.length,
    p = L ? pi(L.asker) : -1;
  if (p < 0) return "";
  for (let i = 1; i <= k; i++) {
    const q = S.players[(p + i) % k];
    if (!el.includes(q)) return q;
  }
  return "";
};
const newTurn = (missed) => ({
  type: missed ? "missed" : "normal",
  asker: nextAsker() || S.players[0],
  c: [-1, -1, -1],
  resp: "",
  shown: -1,
  acc: null,
});
const sum = (t, i) =>
  `Tour ${i + 1} · ${t.asker || "?"} · ` +
  (t.type === "missed"
    ? "manqué"
    : t.type === "move"
      ? "déplacement sans hypothèse"
      : t.c.every((x) => x >= 0)
        ? t.c.map((c) => NM[c]).join(" / ") +
          " → " +
          (t.resp === "none"
            ? "personne"
            : t.resp
              ? t.resp + (t.shown >= 0 ? " (" + NM[t.shown] + ")" : "")
              : "réponse ?")
        : "incomplet") +
  (t.acc
    ? ` · accusation ${t.acc.ok ? "correcte" : "incorrecte"} (${t.acc.p || "?"})`
    : "");
function showTurn() {
  $("sugInfo").textContent = "";
  const t = S.turns[S.idx],
    pl = S.players,
    el = elim(S.idx),
    meN = pl[S.me],
    mine = t.resp === meN;
  sel(
    "asker",
    pl.filter((p) => !el.includes(p) || p === t.asker).map((p) => [p, p]),
    "Qui joue ?",
    t.asker,
  );
  $("entryType").value = t.type;
  GR.forEach(([g, a, b], k) =>
    sel("c" + k, cardOpts(a, b), "— " + g + " —", nv(t.c[k])),
  );
  sel(
    "resp",
    [
      ["none", "Personne n'a montré de carte"],
      ...pl.filter((p) => p !== t.asker).map((p) => [p, p]),
    ],
    "— réponse non renseignée —",
    t.resp,
  );
  sel(
    "shown",
    t.c
      .filter((c) => c >= 0 && (!mine || S.own.includes(c)))
      .map((c) => [c, NM[c]]),
    mine ? "— carte que j'ai montrée —" : "Carte non vue / inconnue",
    nv(t.shown),
  );
  $("sug").classList.toggle("hidden", t.type === "missed" || t.type === "move");
  renderRooms(t);
  mineOnly();
  renderBrief();
  accAlert();
  $("shownWrap").classList.toggle("hidden", !t.resp || t.resp === "none");
  $("tip").textContent =
    (t.type === "move"
      ? "Déplacement : le joueur ne formule aucune hypothèse à ce tour, donc rien n'est déduit. Tu peux tout de même saisir une accusation en fin de tour."
      : t.type === "missed"
        ? "Tour manqué : seul le joueur est noté ; aucune carte ni réponse n'est supposée, personne n'est déduit « passé »."
        : t.asker === meN
          ? "Ton hypothèse : indique qui t'a montré une carte (ou personne) et la carte vue."
          : mine
            ? "Tu réponds : indique précisément la carte que tu as montrée."
            : "Hypothèse d'un autre joueur : indique qui a répondu, et la carte seulement si tu l'as vue.") +
    (el.includes(t.asker)
      ? " ⚠ Ce joueur est éliminé par une accusation antérieure."
      : "");
  $("turnTitle").textContent = "Tour " + (S.idx + 1);
  $("turnProgress").textContent = S.idx + 1 + " / " + S.turns.length;
  $("prev").disabled = !S.idx;
  const a = t.acc;
  $("accToggle").value = a ? "yes" : "no";
  $("accFields").classList.toggle("hidden", !a);
  if (a) {
    $("accWho").textContent =
      "Accusateur : " +
      t.asker +
      " (joueur en cours)" +
      (t.asker === meN
        ? " — ta main est exclue des choix ; combinaison la plus probable présélectionnée."
        : "");
    GR.forEach(([g, x, y], k) =>
      sel(
        "accC" + k,
        cardOpts(x, y).filter(([c]) => t.asker !== meN || !S.own.includes(c)),
        g,
        nv(a.c[k]),
      ),
    );
    $("accRes").value = a.ok ? "ok" : "bad";
  }
  const h = $("historyList");
  h.innerHTML = "";
  S.turns.forEach((x, i) => {
    const b = document.createElement("button");
    b.textContent = sum(x, i);
    b.className = i === S.idx ? "active" : "";
    b.onclick = () => {
      S.idx = i;
      showTurn();
      document.querySelector("[data-tab=entry]").click();
    };
    h.append(b);
  });
}
function capture() {
  const t = S.turns[S.idx];
  t.asker = $("asker").value;
  t.type = $("entryType").value;
  t.c = [0, 1, 2].map((k) => num($("c" + k).value));
  t.resp = $("resp").value;
  t.shown = num($("shown").value);
  if (t.resp === t.asker) t.resp = "";
  if (!t.resp || t.resp === "none" || !t.c.includes(t.shown)) t.shown = -1;
  t.acc =
    $("accToggle").value === "yes"
      ? {
          p: t.asker,
          c: [0, 1, 2].map((k) => num($("accC" + k).value)),
          ok: $("accRes").value === "ok",
        }
      : null;
  ver++;
  save();
  banner();
}
let overKey = "";
function showOver(w) {
  const me = w.acc.p === S.players[S.me];
  $("overT").textContent = me ? "Victoire !" : w.acc.p + " remporte la partie";
  $("overS").textContent = me
    ? "Ton accusation est correcte. Partie terminée."
    : w.acc.p + " a trouvé la bonne combinaison. Partie terminée.";
  $("overSol").innerHTML = GR.map(
    ([g], k) => `<div><small>${g}</small>${E(NM[w.acc.c[k]])}</div>`,
  ).join("");
  $("over").classList.remove("hidden");
}
function banner() {
  if (!S.started) return;
  const M = build(S.turns);
  let h = "";
  if (!solveR(M, null, 3e4)) {
    const m = explain();
    h = `<div class="callout warn">⚠ ${(m.length ? m : ["Calcul trop long : cohérence non établie. Vérifie les tailles de mains et tes cartes."]).map(E).join("<br>")}</div>`;
  }
  const w = S.turns.find((t) => t.acc?.ok && t.acc.c.every((x) => x >= 0));
  if (w) {
    const k = w.acc.p + w.acc.c.join();
    if (overKey !== k) {
      overKey = k;
      showOver(w);
    }
  } else overKey = "";
  if (w)
    h += `<div class="callout">🏁 Partie terminée : ${E(w.acc.p)} a accusé correctement ${w.acc.c.map((c) => E(NM[c])).join(", ")}.</div>`;
  $("alert").innerHTML = h;
}
const stat = (c) => {
  const f = R.F[c],
    n = R.n,
    ls = [...Array(n + 1).keys()].filter((L) => (f >> L) & 1);
  return ls.length === 1
    ? ls[0] === n
      ? "Certainement dans l'enveloppe"
      : ls[0] === S.me
        ? "Certainement dans ta main"
        : "Certainement chez " + S.players[ls[0]]
    : (f >> n) & 1
      ? "Emplacement inconnu"
      : "Impossible dans l'enveloppe";
};
function renderDeduce() {
  const box = $("possibilities");
  if (R.bad) {
    box.innerHTML = `<div class="callout warn">Contradiction : aucune répartition ne respecte les informations saisies.<br>${(R.msgs.length ? R.msgs : ["Cause non localisée (calcul non conclu)."]).map(E).join("<br>")}</div>`;
    $("advice").innerHTML = "";
    return;
  }
  const { F, P, n, EV, un } = R;
  box.innerHTML =
    `<p><b>${EV.length}</b> combinaison(s) possible(s) — ${un ? un + " non tranchée(s) (limite de calcul)" : "calcul exact"}. ${R.exact ? "Les % sont exacts (toutes les répartitions compatibles sont prises en compte)." : "Les « ≈ % » sont estimés par échantillonnage."}</p><div class="resultgrid">` +
    GR.map(
      ([g, a, b]) =>
        `<div class="result"><b>${g}s</b>` +
        NM.map((nm, c) =>
          c >= a && c < b && (F[c] >> n) & 1
            ? `<p>${E(nm)} <span class="pr">${F[c] === 1 << n ? "certain" : (R.exact ? "" : "≈") + pp(P[c][n]) + " %"}</span></p>`
            : "",
        ).join("") +
        "</div>",
    ).join("") +
    "</div>";
  ["target", "etarget"].forEach((id) =>
    [...$(id).options].forEach(
      (o, c) =>
        (o.textContent = `${NM[c]} (${R.exact ? "" : "≈"}${pp(P[c][n])} % enveloppe)`),
    ),
  );
  renderAdvice();
}
const pp = (p) =>
    R.exact
      ? Math.round(p * 100)
      : Math.min(99, Math.max(1, Math.round(p * 100))),
  mine = () => S.turns[S.idx]?.asker === S.players[S.me];
function mineOnly() {
  const m = mine();
  $("mySug").classList.toggle("hidden", !m);
  $("advPanel").classList.toggle("hidden", !m);
}
let bj = 0;
let aj = 0;
async function accAlert() {
  const el = $("turnAlert"),
    id = ++aj;
  el.innerHTML = "";
  if (
    !S.started ||
    document.body.classList.contains("clean") ||
    !mine() ||
    elim(S.idx).includes(S.turns[S.idx].asker)
  )
    return;
  await compute(0);
  if (id !== aj || !R || R.bad || R.ver !== ver) return;
  const d = decide();
  if (d.cert)
    el.innerHTML = `<div class="callout" style="background:var(--green)"><b>✅ Accuse maintenant</b><br>${d.t.map((c) => E(NM[c])).join(" + ")}</div>`;
}
async function renderBrief() {
  const el = $("brief");
  if (!document.body.classList.contains("clean") || !S.started) return;
  const id = ++bj,
    t = S.turns[S.idx],
    m = mine(),
    step =
      t.type === "move"
        ? "Déplacement : rien à saisir. Passe au tour suivant."
        : m
          ? "À toi : touche 💡 pour obtenir une hypothèse, puis indique qui t'a montré une carte."
          : "Tour de " +
            t.asker +
            " : saisis son hypothèse et qui a montré une carte, puis « Enregistrer & suivant ».";
  let h = `<h2>${E(t.asker)}${m ? " (toi)" : ""}</h2><p><b>${E(step)}</b></p>`;
  el.innerHTML = h;
  await compute(0);
  if (id !== bj || !R) return;
  if (R.bad)
    h += `<div class="callout">⚠ Contradiction : une saisie est incohérente. ${E(R.msgs.join(" "))}</div>`;
  else {
    const n = R.n;
    h += `<h3>Enveloppe <button class="q" type="button" data-h="Les trois cartes cachées. « certain » = déduit à coup sûr. Sinon : les cartes encore possibles avec leur probabilité${R.exact ? " exacte" : " estimée"}.">?</button></h3>`;
    GR.forEach(([g, a, b]) => {
      const cs = [];
      for (let c = a; c < b; c++) if ((R.F[c] >> n) & 1) cs.push(c);
      cs.sort((x, y) => R.P[y][n] - R.P[x][n]);
      h +=
        `<p><b>${g} :</b> ` +
        (cs.length === 1
          ? `${E(NM[cs[0]])} ✔ certain`
          : cs
              .slice(0, 3)
              .map((c) => `${E(NM[c])} ${pp(R.P[c][n])} %`)
              .join(" · ") + (cs.length > 3 ? ` · +${cs.length - 3}` : "")) +
        "</p>";
    });
    if (m) {
      const d = decide();
      h += d.cert
        ? `<div class="callout" style="background:var(--green)"><b>✅ Accuse maintenant</b><br>${d.t.map((c) => E(NM[c])).join(" + ")}</div>`
        : `<div class="callout"><b>${d.p >= 0.6 ? "⚖️ Accusation risquée" : "🔎 Enquête"}</b><br>${d.p >= 0.6 ? "Combinaison la plus probable (" + pp(d.p) + " %) : " + d.t.map((c) => E(NM[c])).join(" + ") + ". Sinon, enquête avec 💡." : "Touche 💡 pour obtenir une hypothèse."}</div>`;
    }
  }
  el.innerHTML = h;
}
async function renderAdvice() {
  mineOnly();
  if (!mine()) return;
  const adv = $("advice");
  if (!R || R.bad || R.ver !== ver) return;
  if (elim(S.turns.length).includes(S.players[S.me])) {
    adv.textContent = "Tu es éliminé : tu ne peux plus formuler d'hypothèse.";
    return;
  }
  const d = decide(),
    pc = (v) => Math.round(v * 100) + " %",
    nm = d.t.map((c) => E(NM[c])).join(" + "),
    dec = d.cert
      ? `<div class="callout" style="background:var(--green)"><b>✅ Accuse maintenant : ${nm}</b><br>L'enveloppe est certaine (calcul exact).</div>`
      : `<div class="callout"><b>${d.p >= 0.6 ? "⚖️ Accusation possible mais risquée" : "🔎 Enquête recommandée"}</b><br>${R.EV.length} combinaisons possibles ; la plus probable (${nm}) ${R.EP ? "=" : "≈"} ${pc(d.p)} (${R.EP ? "exact" : "estimation"}). ${d.p >= 0.6 ? "Une erreur t'empêche de formuler d'autres hypothèses : enquête encore, sauf si un adversaire est sur le point de gagner." : "Accuser maintenant serait trop risqué."}</div>`;
  adv.innerHTML = dec;
  if (d.cert) return;
  const key = advKey();
  await compute(1);
  if (R.ver !== ver || AC.key !== key) return;
  const { top, H3, N } = AC.res,
    mode = $("mode").value,
    lab = {
      auto: "trouver l'enveloppe au plus vite",
      balanced: "réduire l'ensemble des possibilités",
      s: "identifier le suspect",
      w: "identifier l'arme",
      r: "identifier la pièce",
      confirm: "tester la carte choisie",
      bluff: "bluff avec mes propres cartes",
    }[mode];
  adv.innerHTML =
    dec +
      top
        .map((o, i) => {
          const by = {},
            rev = [];
          for (const [k, v] of o.Po) {
            const p = k === 999 ? -1 : k >> 5;
            by[p] = (by[p] || 0) + v;
            if (k !== 999) rev.push([k, v]);
          }
          const own = o.t.filter((c) => S.own.includes(c)).map((c) => NM[c]),
            sure = o.t.filter((c) => R.F[c] === 1 << R.n).map((c) => NM[c]);
          return (
            `<div class="recommend"><b>${i + 1}. ${o.t.map((c) => E(NM[c])).join(" + ")}</b><br>Objectif : ${lab}. Gain estimé ≈ <b>${o.G.toFixed(2)} bit</b> (toutes les cartes), ≈ ${o.I[3].toFixed(2)} bit (enveloppe).<br>Combinaisons possibles : ${R.EV.length} ; en pratique ≈ ${Math.round(2 ** H3)} → ≈ ${Math.round(2 ** (H3 - o.I[3]))} après la réponse.<br>Qui montrera probablement : ${Object.entries(
              by,
            )
              .sort((a, b) => b[1] - a[1])
              .map(
                ([p, v]) =>
                  (p < 0 ? "personne" : E(S.players[p])) + " " + pc(v),
              )
              .join(" · ")}<br>Cartes qu'on peut te montrer : ${
              rev
                .sort((a, b) => b[1] - a[1])
                .slice(0, 4)
                .map(
                  ([k, v]) =>
                    E(S.players[k >> 5]) +
                    " → " +
                    E(NM[k & 31]) +
                    " (" +
                    pc(v) +
                    ")",
                )
                .join(" · ") || "aucune"
            }` +
            (own.length
              ? `<br>Bluff : contient ${own.map(E).join(", ")} (dans ta main).`
              : "") +
            (sure.length
              ? `<br>Contient ${sure.map(E).join(", ")}, certain(e) dans l'enveloppe.`
              : "") +
            "</div>"
          );
        })
        .join("") || "<p class='hint'>Aucune hypothèse pour ce filtre.</p>";
  adv.innerHTML += `<p class="hint">Probabilités exactes ; gain et réponses probables estimés sur ${N} simulations. On suppose qu'un joueur ayant plusieurs des cartes demandées en montre une au hasard. 1 bit = possibilités divisées par 2.</p>`;
}
function renderKnown() {
  $("myCards").innerHTML = GR.map(
    ([g, a, b]) =>
      `<p><b>${g}s :</b> ${
        S.own
          .filter((c) => c >= a && c < b)
          .map((c) => E(NM[c]))
          .join(", ") || "—"
      }</p>`,
  ).join("");
  if (R.bad) {
    $("matrix").innerHTML =
      "<caption>⚠ Contradiction : clique sur une case ⊕/⊖ pour la modifier (⊕ → ⊖ → vide) jusqu'à ce que la contradiction disparaisse.</caption><tr><th>Carte</th>" +
      S.players.map((p) => `<th>${E(p)}</th>`).join("") +
      "</tr>" +
      NM.map(
        (nm, c) =>
          `<tr><td>${E(nm)}</td>` +
          S.players
            .map((_, L) => {
              const k = c + "|" + L,
                f = S.facts[k],
                q = L !== S.me;
              return `<td class="${q ? "p" : ""}" ${q ? `data-k="${k}"` : ""}>${f === 1 ? "⊕" : f === 0 ? "⊖" : "·"}</td>`;
            })
            .join("") +
          "</tr>",
      ).join("");
    return;
  }
  const { F, P, n } = R;
  $("matrix").innerHTML =
    "<tr><th>Carte</th><th>Statut</th>" +
    S.players.map((p) => `<th>${E(p)}</th>`).join("") +
    "<th>Env.</th></tr>" +
    NM.map(
      (nm, c) =>
        `<tr><td>${E(nm)}</td><td class="pr">${stat(c)}</td>` +
        [...Array(n + 1).keys()]
          .map((L) => {
            const k = c + "|" + L,
              f = S.facts[k],
              sure = F[c] === 1 << L,
              can = (F[c] >> L) & 1,
              p = L < n && L !== S.me;
            return `<td class="${sure ? "ok" : can ? "" : "no"}${p ? " p" : ""}" ${p ? `data-k="${k}"` : ""}>${sure ? "✓" : can ? (R.exact ? "" : "≈") + pp(P[c][L]) + " %" : "✗"}${f === 1 ? " ⊕" : f === 0 ? " ⊖" : ""}</td>`;
          })
          .join("") +
        "</tr>",
    ).join("");
}
async function refresh() {
  if (!S.started) return;
  const a = document.querySelector(".sub.active").id;
  if (a !== "deduce" && a !== "known") return;
  await compute(a === "deduce" ? 1 : 0);
  if (!R || R.ver !== ver) return;
  if (a === "deduce") renderDeduce();
  else renderKnown();
}
function begin() {
  $("setup").classList.remove("active");
  $("game").classList.add("active");
  showTurn();
  banner();
  ver++;
}
