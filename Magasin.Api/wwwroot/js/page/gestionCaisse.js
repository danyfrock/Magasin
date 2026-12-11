import { createGestionCaisseVM } from "../viewModel/gestionCaisseVM.js";
import { CaisseCreateModel } from "../model/caisseCreateModel.js";

const vm = createGestionCaisseVM();
let caisseEnEdition = null;

const dom = {
  titre: document.getElementById("titre-formulaire-caisse"),
  form: document.getElementById("form-caisse"),
  nom: document.getElementById("input-caisse-nom"),
  codeBarre: document.getElementById("input-caisse-codebarre"),
  scannable: document.getElementById("input-caisse-scannable"),
  btnAnnuler: document.getElementById("btnAnnulerCaisse"),
  btnImprimer: document.getElementById("btnImprimerEtiquettes"),
  zoneImpression: document.getElementById("print-area") || document.getElementById("zone-impression-etiquettes"),
  chkInactives: document.getElementById("chkAfficherInactives")
};

function formaterScannable(cell) {
  const b64 = cell.getValue();
  if (!b64) return "-";
  return `<img src="data:image/png;base64,${b64}" alt="Code-barres" style="max-height:36px;">`;
}

const tableCaisses = new Tabulator("#table-caisses", {
  layout: "fitColumns",
  placeholder: "Aucune caisse enregistrée",
  columns: [
    { title: "Nom", field: "nom", headerFilter: "input", headerFilterPlaceholder: "Filtrer..." },
    { title: "Code-barres", field: "codeBarre", width: 180, headerFilter: "input", headerFilterPlaceholder: "Code..." },
    { title: "Scannable", field: "scannableCodebarre", width: 190, formatter: formaterScannable },
    {
      title: "Active",
      field: "estActive",
      width: 100,
      hozAlign: "center",
      formatter: c => (c.getValue() ? "✔" : "✖")
    },
    {
      title: "Modifier",
      headerSort: false,
      width: 120,
      hozAlign: "center",
      formatter: () => '<button type="button" class="btn btn-secondary">Modifier</button>',
      cellClick: (_e, cell) => passerEnEdition(cell.getRow().getData())
    },
    {
      title: "Supprimer",
      headerSort: false,
      width: 120,
      hozAlign: "center",
      formatter: () => '<button type="button" class="btn btn-annuler">Supprimer</button>',
      cellClick: async (_e, cell) => supprimerCaisse(cell.getRow().getData())
    }
  ]
});

function rafraichirVue() {
  const inclureInactives = Boolean(dom.chkInactives?.checked);
  const lignes = inclureInactives
    ? vm.caisses
    : (vm.caisses ?? []).filter(c => c.estActive !== false);
  tableCaisses.replaceData(lignes);
}

function reinitialiserFormulaire() {
  caisseEnEdition = null;
  dom.titre.textContent = "Nouvelle caisse";
  dom.form.reset();
  dom.nom.focus();
}

function passerEnEdition(caisse) {
  caisseEnEdition = caisse;
  dom.titre.textContent = `Modifier la caisse : ${caisse.nom}`;
  dom.nom.value = caisse.nom ?? "";
  dom.codeBarre.value = caisse.codeBarre ?? "";
  dom.scannable.value = caisse.scannableCodebarre ? "Généré (PNG)" : "";
  dom.nom.focus();
}

function imprimerEtiquettes() {
  const source = caisseEnEdition ? [caisseEnEdition] : tableCaisses.getData("active");
  const etiquettes = vm.construireEtiquettes(source);

  if (etiquettes.length === 0) {
    alert("Aucune caisse active à imprimer.");
    return;
  }

  const cartesHtml = etiquettes.map(etiquette => {
    const imgHtml = etiquette.scannableCodebarre
      ? `<img src="data:image/png;base64,${etiquette.scannableCodebarre}" alt="${etiquette.codeBarre || "Code-barres"}">`
      : "";
    return `
      <div class="etiquette">
        <div class="etiquette-nom">${etiquette.nom ?? ""}</div>
        ${imgHtml}
      </div>
    `;
  }).join("");

  const win = window.open("", "_blank", "width=900,height=700");
  if (!win) {
    alert("Autorise les pop-ups pour imprimer les étiquettes.");
    return;
  }

  win.document.write(`<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <title>Étiquettes caisses</title>
  <style>
    @page { size: A4; margin: 5mm 7mm; }
    body { margin: 0; font-family: sans-serif; }
    .grille-etiquettes {
      display: grid;
      grid-template-columns: repeat(3, 63.5mm);
      gap: 2mm 2.5mm;
      width: 196mm;
    }
    .etiquette {
      width: 63.5mm;
      height: 38.1mm;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      align-items: center;
      padding: 3mm;
      box-sizing: border-box;
      border: 1px dotted #ccc;
      text-align: center;
      overflow: hidden;
      break-inside: avoid;
    }
    .etiquette-nom {
      width: 100%;
      font-weight: 700;
      font-size: 11pt;
      line-height: 1.2;
      max-height: 2.4em;
      overflow: hidden;
    }
    .etiquette img {
      height: 18mm;
      max-width: 55mm;
      object-fit: contain;
    }
  </style>
</head>
<body>
  <div class="grille-etiquettes">${cartesHtml}</div>
</body>
</html>`);
  win.document.close();

  win.onload = () => {
    win.focus();
    win.print();
    win.close();
  };
}

async function enregistrerCaisse(event) {
  event.preventDefault();
  const nom = dom.nom.value.trim();
  if (!nom) return dom.nom.focus();

  if (caisseEnEdition) {
    await vm.modifierCaisse({
      id: caisseEnEdition.id,
      codeBarre: dom.codeBarre.value.trim() || caisseEnEdition.codeBarre || "",
      nom,
      estActive: caisseEnEdition.estActive ?? true
    });
  } else {
    await vm.creerCaisse(new CaisseCreateModel({ codeBarre: "", nom, estActive: true }));
  }

  reinitialiserFormulaire();
  rafraichirVue();
}

async function supprimerCaisse(caisse) {
  if (!caisse) return;
  const maj = await vm.desactiverCaisse(caisse.id);
  if (caisseEnEdition?.id === maj.id) reinitialiserFormulaire();
  rafraichirVue();
}

dom.form.addEventListener("submit", enregistrerCaisse);
dom.btnAnnuler.addEventListener("click", reinitialiserFormulaire);
dom.btnImprimer?.addEventListener("click", imprimerEtiquettes);
dom.chkInactives?.addEventListener("change", rafraichirVue);

(async function init() {
  await vm.chargerCaisses();
  rafraichirVue();
})();
