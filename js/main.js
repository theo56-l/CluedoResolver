/* ===== Événements ===== */
function checkSetup() {
  const rows = [...$("names").children],
    me = +($("names").querySelector("input[type=radio]:checked")?.value || 0),
    m = cfgIssues(
      rows.length,
      rows.map((d) => +d.children[1].value || 0),
      me,
      S.own,
    );
  $("setupAlert").innerHTML = m.length
    ? `<div class="callout warn">⚠ ${m.map(E).join("<br>")}</div>`
    : "";
  return m;
}
function fillFirst() {
  const v = $("first").value;
  $("first").innerHTML =
    '<option value="">— inconnu —</option>' +
    [...$("names").children]
      .map(
        (d, i) =>
          `<option value="${i}">${E(d.children[0].value || "Joueur " + (i + 1))}</option>`,
      )
      .join("");
  $("first").value = v;
}
// Donne 18 cartes en tour de table à partir du premier servi : les x premiers servis ont une carte de plus (modifiable)
function suggestSizes() {
  const rows = [...$("names").children],
    n = rows.length,
    b = Math.floor(18 / n),
    x = 18 % n,
    f = $("first").value;
  rows.forEach((d, i) => {
    const z = d.children[1],
      v = !x ? b : f === "" ? "" : b + ((i - +f + n) % n < x ? 1 : 0);
    if (!z.value || z.dataset.auto) {
      z.value = v;
      z.dataset.auto = v ? 1 : "";
    }
  });
  $("dealHint").textContent = x
    ? `18 cartes pour ${n} joueurs : ${x} joueur(s) en auront ${b + 1}, ${n - x} en auront ${b}.` +
      (f === ""
        ? " Indique le premier servi pour savoir lesquels (sinon l'appli teste les deux cas)."
        : " Tailles pré-remplies, modifiables.")
    : `Chaque joueur reçoit ${b} cartes.`;
}
const setupChanged = () => {
  fillFirst();
  suggestSizes();
  checkSetup();
};
$("count").onchange = () => {
  buildNames();
  setupChanged();
};
buildNames();
cardPicker("setupCards", [], (c, on) => {
  setOwn(c, on);
  checkSetup();
});
$("first").onchange = () => {
  suggestSizes();
  checkSetup();
};
$("names").addEventListener("input", (e) => {
  if (e.target.type === "number") delete e.target.dataset.auto;
  fillFirst();
  checkSetup();
});
$("names").addEventListener("change", checkSetup);
setupChanged();
$("start").onclick = () => {
  const rows = [...$("names").children],
    names = rows.map((d) => d.children[0].value.trim());
  if (names.some((x) => !x) || new Set(names).size !== names.length)
    return alert("Chaque joueur doit avoir un nom distinct.");
  if (checkSetup().length) return;
  S.players = names;
  S.me = +($("names").querySelector("input[type=radio]:checked")?.value || 0);
  S.sizes = rows.map((d) => +d.children[1].value || 0);
  S.facts = {};
  S.turns = [];
  S.turns.push(newTurn());
  S.idx = 0;
  S.started = true;
  save();
  begin();
};
document.querySelectorAll("#entry select").forEach(
  (s) =>
    (s.onchange = () => {
      capture();
      showTurn();
      autoAcc();
    }),
);
const MODES = [
  ["auto", "Auto : accuser ou enquêter"],
  ["balanced", "En apprendre le plus possible"],
  ["s", "Identifier le suspect"],
  ["w", "Identifier l'arme"],
  ["r", "Identifier la pièce"],
  ["confirm", "Tester une carte supposée dans l'enveloppe"],
  ["bluff", "Bluff : inclure une de mes cartes"],
];
["mode", "emode"].forEach(
  (id) =>
    ($(id).innerHTML = MODES.map(
      ([v, l]) => `<option value="${v}">${l}</option>`,
    ).join("")),
);
["target", "etarget"].forEach(
  (id) =>
    ($(id).innerHTML = NM.map(
      (n, c) => `<option value="${c}">${E(n)}</option>`,
    ).join("")),
);
const stratUI = () =>
  ["tw", "etw"].forEach((id) =>
    $(id).classList.toggle("hidden", $("mode").value !== "confirm"),
  );
["mode", "emode", "target", "etarget"].forEach(
  (id) =>
    ($(id).onchange = (e) => {
      const k = id.replace(/^e(?=mode|target)/, "");
      $(k).value = $("e" + k).value = e.target.value;
      stratUI();
      if (document.querySelector(".sub.active").id === "deduce") refresh();
    }),
);
const SEC = { 17: 20, 20: 17, 19: 14, 14: 19 },
  ROOMS = [12, 13, 14, 15, 16, 17, 18, 19, 20];
function renderRooms(t) {
  t.rooms = t.rooms || [];
  $("rooms").innerHTML = ROOMS.map(
    (c) =>
      `<button type="button" class="chip${t.rooms.includes(c) ? " on" : ""}" data-r="${c}">${E(NM[c])}</button>`,
  ).join("");
  $("pos").innerHTML =
    '<option value="">Passage secret : je suis dans… (facultatif)</option>' +
    Object.keys(SEC)
      .map(
        (c) =>
          `<option value="${c}">${E(NM[c])} → passage vers ${E(NM[SEC[c]])}</option>`,
      )
      .join("");
}
function setRooms(t) {
  save();
  renderRooms(t);
  refresh();
}
async function autoAcc() {
  const t = S.turns[S.idx];
  if (
    !t.acc ||
    t.asker !== S.players[S.me] ||
    t.acc.c.every((x) => x >= 0) ||
    elim(S.idx).includes(t.asker)
  )
    return;
  await compute(0);
  if (S.turns[S.idx] !== t || !R || R.bad || R.ver !== ver || !t.acc) return;
  const d = decide();
  t.acc.c = d.t.slice();
  t.acc.ok = !!d.cert;
  ver++;
  save();
  banner();
  showTurn();
}
$("suggest").onclick = async () => {
  const info = $("sugInfo"),
    t = S.turns[S.idx];
  if (elim(S.idx).includes(S.players[S.me]))
    return (info.textContent = "Tu es éliminé : plus d'hypothèse possible.");
  await compute(1);
  if (!R || R.ver !== ver) return;
  if (R.bad) return (info.textContent = "Contradiction : " + R.msgs.join(" "));
  const d = decide();
  if (d.cert) {
    t.asker = S.players[S.me];
    t.acc = { p: t.asker, c: d.t.slice(), ok: true };
    ver++;
    save();
    banner();
    showTurn();
    return (info.textContent =
      "✅ Enveloppe certaine : accusation pré-remplie (" +
      d.t.map((c) => NM[c]).join(" + ") +
      "). Décoche-la si tu ne l'as pas faite.");
  }
  if (AC.key !== advKey() || !AC.res.top.length)
    return (info.textContent = "Aucune hypothèse pour ce filtre.");
  const o = AC.res.top[0];
  Object.assign(t, {
    type: "normal",
    asker: S.players[S.me],
    c: o.t.slice(),
    resp: "",
    shown: -1,
  });
  ver++;
  save();
  banner();
  showTurn();
  info.textContent =
    `Hypothèse remplie : ${o.t.map((c) => NM[c]).join(" + ")} — gain ≈ ${o.G.toFixed(2)} bit. ` +
    (d.p >= 0.6
      ? `⚖️ Accusation possible (≈ ${Math.round(d.p * 100)} %, risquée). `
      : "🔎 Enquête recommandée. ") +
    "Saisis ensuite la réponse.";
};
stratUI();
$("next").onclick = () => {
  if (S.idx === S.turns.length - 1) S.turns.push(newTurn());
  S.idx++;
  save();
  showTurn();
};
$("prev").onclick = () => {
  S.idx--;
  showTurn();
};
$("addMissed").onclick = () => {
  S.turns.push(newTurn(1));
  S.idx = S.turns.length - 1;
  ver++;
  save();
  showTurn();
  banner();
};
$("del").onclick = () => {
  if (S.turns.length > 1 && confirm("Supprimer ce tour ?")) {
    S.turns.splice(S.idx, 1);
    S.idx = Math.max(0, S.idx - 1);
    ver++;
    save();
    showTurn();
    banner();
  }
};
document.querySelectorAll(".tab").forEach(
  (b) =>
    (b.onclick = () => {
      document
        .querySelectorAll(".tab,.sub")
        .forEach((x) => x.classList.remove("active"));
      b.classList.add("active");
      $(b.dataset.tab).classList.add("active");
      refresh();
    }),
);
$("matrix").onclick = (e) => {
  const k = e.target.dataset.k;
  if (!k) return;
  const v = S.facts[k];
  if (v === undefined) S.facts[k] = 1;
  else if (v === 1) S.facts[k] = 0;
  else delete S.facts[k];
  ver++;
  save();
  banner();
  refresh();
};
$("save").onclick = () => save();
$("rooms").onclick = (e) => {
  const r = +e.target.dataset.r,
    t = S.turns[S.idx];
  if (!r) return;
  t.rooms = t.rooms.includes(r)
    ? t.rooms.filter((x) => x !== r)
    : [...t.rooms, r];
  setRooms(t);
};
$("pos").onchange = () => {
  const t = S.turns[S.idx],
    r = SEC[+$("pos").value];
  if (r && !t.rooms.includes(r)) t.rooms.push(r);
  setRooms(t);
};
$("overClose").onclick = () => $("over").classList.add("hidden");
$("overNew").onclick = () => {
  $("over").classList.add("hidden");
  $("reset").click();
};
$("overHist").onclick = () => {
  $("over").classList.add("hidden");
  document.querySelector("[data-tab=history]").click();
};
$("reset").onclick = () => {
  if (confirm("Effacer la partie en cours ?")) {
    try {
      localStorage.removeItem(KEY);
    } catch (e) {}
    location.reload();
  }
};
$("export").onclick = () => {
  const a = document.createElement("a"),
    u = URL.createObjectURL(
      new Blob([JSON.stringify(S, null, 2)], { type: "application/json" }),
    );
  a.href = u;
  a.download = "cluedo-partie.json";
  a.click();
  URL.revokeObjectURL(u);
};
function validSave(o) {
  return (
    o &&
    Array.isArray(o.players) &&
    o.players.length > 0 &&
    o.players.every((p) => typeof p === "string") &&
    Number.isInteger(o.me) &&
    o.me >= 0 &&
    o.me < o.players.length &&
    Array.isArray(o.turns) &&
    o.turns.length > 0 &&
    o.turns.every(
      (x) =>
        x &&
        typeof x === "object" &&
        typeof x.type === "string" &&
        Array.isArray(x.c),
    )
  );
}
$("import").onchange = (e) => {
  const f = e.target.files[0];
  if (!f) return;
  f.text().then((t) => {
    try {
      const o = JSON.parse(t);
      if (!validSave(o)) throw 0;
      S = { ...S, ...o, facts: o.facts || {} };
      save();
      location.reload();
    } catch (_) {
      alert("Fichier de sauvegarde invalide.");
    }
  });
};
try {
  const old = JSON.parse(localStorage.getItem(KEY));
  if (validSave(old) && old.started) S = { ...S, ...old };
} catch (e) {}
if (S.started) {
  S.idx = Math.min(S.idx, S.turns.length - 1);
  begin();
}
const VK = "cluedo-vue";
function setView(v) {
  document.body.classList.toggle("clean", v === "clean");
  $("vClassic").classList.toggle("on", v !== "clean");
  $("vClean").classList.toggle("on", v === "clean");
  try {
    localStorage.setItem(VK, v);
  } catch (e) {}
  if (S.started) showTurn();
}
$("vClassic").onclick = () => setView("classic");
$("vClean").onclick = () => setView("clean");
const QH = {
  entryType:
    "Tour avec hypothèse : tu as entendu l'hypothèse. Déplacement : le joueur n'a rien demandé. Manqué : tu n'as pas vu le tour, rien n'est déduit.",
  resp: "Le premier joueur, dans l'ordre du tour, qui a montré une carte. « Personne » si aucun n'a pu répondre.",
  shown:
    "Seulement si tu as vu la carte (tu as demandé ou répondu). Sinon laisse vide.",
  rooms:
    "Facultatif. Coche les pièces que ton dé te permet d'atteindre : l'hypothèse sera choisie parmi elles (aucune cochée = toutes). Passage secret : si tu es dans Cuisine, Bureau, Salon ou Jardin d'hiver, choisis ta pièce dans le menu pour ajouter la pièce reliée.",
  emode:
    "Auto : l'appli choisit entre accuser et enquêter. Les autres modes ciblent un suspect, une arme ou une pièce précise.",
  accToggle:
    "Incorrecte : le joueur ne formule plus d'hypothèse mais répond encore, et la combinaison est exclue. Correcte : l'enveloppe est connue, fin de partie.",
};
const qb = (h) =>
  `<button type="button" class="q" data-h="${h.replace(/"/g, "&quot;")}">?</button>`;
Object.entries(QH).forEach(([id, h]) => {
  const l = $(id).previousElementSibling;
  if (l) l.insertAdjacentHTML("beforeend", qb(h));
});
document.querySelectorAll("#setup .panel > h2").forEach((h) => {
  const n = h.nextElementSibling;
  if (n && n.classList.contains("hint"))
    h.insertAdjacentHTML("beforeend", qb(n.textContent));
});
document.addEventListener("click", (e) => {
  const b = e.target.closest(".q");
  if (!b) return;
  e.preventDefault();
  const k = b.closest("label,h2,h3") || b.parentElement,
    nx = k.nextElementSibling;
  if (nx && nx.classList.contains("qbox")) {
    nx.remove();
    return;
  }
  const d = document.createElement("div");
  d.className = "qbox";
  d.textContent = b.dataset.h;
  k.after(d);
});
let v0 = "classic";
try {
  v0 = localStorage.getItem(VK) || "classic";
} catch (e) {}
setView(v0);
