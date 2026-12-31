/* ===== Données ===== */
const NM =
    "Olive,Moutarde,Pervenche,Violet,Rose,Leblanc,Chandelier,Poignard,Barre de fer,Révolver,Corde,Clé anglaise,Salle de réception,Salle de billard,Jardin d'hiver,Salle à manger,Entrée,Cuisine,Bibliothèque,Salon,Bureau".split(
      ",",
    ),
  GR = [
    ["Suspect", 0, 6],
    ["Arme", 6, 12],
    ["Pièce", 12, 21],
  ],
  cat = (c) => (c < 6 ? 0 : c < 12 ? 1 : 2),
  $ = (id) => document.getElementById(id),
  KEY = "cluedo-carnet-v7",
  E = (s) =>
    String(s ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    ),
  num = (v) => (v === "" || v == null ? -1 : +v),
  nv = (x) => (x >= 0 ? x : "");
/* S : état persistant. turn = {type,asker,c:[s,w,r],resp:""|"none"|nom,shown:carte|-1,acc:null|{p,c,ok}} ; location 0..n-1 = joueur, n = enveloppe */
let ver = 1,
  S = {
    players: [],
    me: 0,
    sizes: [],
    own: [],
    turns: [],
    idx: 0,
    facts: {},
    started: false,
  },
  R = null;
const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(S));
    $("status").textContent = "Sauvegardé";
  } catch (e) {
    $("status").textContent =
      "Sauvegarde impossible : stockage local indisponible";
  }
};
const pi = (p) => S.players.indexOf(p),
  elim = (i) =>
    S.turns
      .slice(0, i)
      .filter((t) => t.acc && !t.acc.ok && t.acc.p)
      .map((t) => t.acc.p);
