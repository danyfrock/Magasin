import { createLigneVenteModel } from "./ligneVenteModel.js";
import { createPaiementModel } from "./paiementModel.js";
import { DEVISE_PAR_DEFAUT } from "../constants.js";

export const ACTION_PLUS = "plus";
export const ACTION_MOINS = "moins";
export const ACTION_SUPPRIMER = "supprimer";

export const MODE_ESPECES = "especes";
export const MODE_CARTE = "carte";
export const MODE_AIRTEL = "airtel";
export const MODE_MOOV = "moov";

export function createVenteModel(source = {}) {
  const data = source && typeof source === "object" ? source : {};

  const id = data.id ?? null;
  const codeBarre = data.codeBarre ?? data.CodeBarre ?? null;
  const scannableCodebarre = data.scannableCodebarre ?? data.ScannableCodebarre ?? null;
  const date = data.date ?? null;
  const tauxChangeId = data.tauxChangeId ?? data.TauxChangeId ?? null;
  const caisseId = data.caisseId  ?? data.CaisseId  ?? null;
  let ouvertureCaisseId =  data.ouvertureCaisseId  ?? data.OuvertureCaisseId  ?? null;
  const nomCaisse = data.nomCaisse ?? data.NomCaisse ?? null;

  let deviseCaisse = data.deviseCaisse ?? DEVISE_PAR_DEFAUT;

  let lignes = (data.lignes ?? []).map(createLigneVenteModel);
  let paiements = (data.paiements ?? []).map(createPaiementModel);

  function setOuvertureCaisseId(id) {
    ouvertureCaisseId = id != null ? Number(id) : null;
  }

  function recalculerLignes(nouvellesLignes) {
    lignes = nouvellesLignes.map(ligne =>
      typeof ligne.toDto === "function" && "sousTotal" in ligne
        ? ligne
        : createLigneVenteModel(ligne)
    );
  }

  function ajouterProduit(produit) {
    if (!produit) return;

    const idProduit = produit.id ?? produit.produitId ?? null;
    if (idProduit === null) return;

    const existante = lignes.find(l => l.produit.id === idProduit);
    if (existante) {
      recalculerLignes(
        lignes.map(l =>
          l.produit.id === idProduit
            ? createLigneVenteModel({
                produitId: l.produit.id,
                produitNom: l.produit.nom,
                prixUnitaire: l.produit.prix,
                codeBarre: l.produit.codeBarre,
                quantite: l.quantite + 1
              })
            : l
        )
      );
      return;
    }

    recalculerLignes([
      ...lignes,
      createLigneVenteModel({
        produitId: idProduit,
        produitNom: produit.nom ?? produit.produitNom,
        prixUnitaire: produit.prix ?? produit.prixUnitaire,
        codeBarre: produit.codeBarre ?? null,
        quantite: 1
      })
    ]);
  }

  function modifierQuantite(produitId, action) {
    const index = lignes.findIndex(l => l.produit.id === produitId);
    if (index === -1) return;

    const courante = lignes[index];
    const copie = [...lignes];

    switch (action) {
      case ACTION_PLUS:
        copie[index] = createLigneVenteModel({
          produitId: courante.produit.id,
          produitNom: courante.produit.nom,
          prixUnitaire: courante.produit.prix,
          codeBarre: courante.produit.codeBarre,
          quantite: courante.quantite + 1
        });
        break;

      case ACTION_MOINS:
        if (courante.quantite - 1 <= 0) {
          copie.splice(index, 1);
        } else {
          copie[index] = createLigneVenteModel({
            produitId: courante.produit.id,
            produitNom: courante.produit.nom,
            prixUnitaire: courante.produit.prix,
            codeBarre: courante.produit.codeBarre,
            quantite: courante.quantite - 1
          });
        }
        break;

      case ACTION_SUPPRIMER:
        copie.splice(index, 1);
        break;

      default:
        return;
    }

    lignes = copie;
  }

  function ajouterPaiement(mode, montant, devise = deviseCaisse, montantOriginal = montant) {
    paiements = [
      ...paiements,
      createPaiementModel({
        mode,
        montant,
        devise,
        montantOriginal
      })
    ];
  }

  function supprimerPaiement(index) {
    if (!Number.isInteger(index) || index < 0 || index >= paiements.length) return;
    paiements = paiements.filter((_, i) => i !== index);
  }

  function getTotal() {
    return lignes.reduce((sum, ligne) => sum + ligne.sousTotal, 0);
  }

  function getTotalPaye() {
    return paiements.reduce((sum, paiement) => sum + paiement.montant, 0);
  }

  function getTotalEncaisse() {
    return paiements
      .filter(p => p.montant > 0)
      .reduce((sum, paiement) => sum + paiement.montant, 0);
  }

  function getTotalRendu() {
    return paiements
      .filter(p => p.montant < 0)
      .reduce((sum, paiement) => sum + Math.abs(paiement.montant), 0);
  }

  function getEcart() {
    return getTotal() - getTotalPaye();
  }

  function getResteAPayer() {
    return Math.max(0, getEcart());
  }

  function getARendre() {
    return Math.max(0, -getEcart());
  }

  function getNombreArticles() {
    return lignes.reduce((sum, ligne) => sum + ligne.quantite, 0);
  }

  function toDto(estFinalisee = true, rendu = 0) {
    return {
      lignes: lignes.map(ligne => ligne.toDto()),
      paiements: paiements.map(paiement => paiement.toDto()),
      rendu: Number(rendu) || 0,
      tauxChangeId,
      deviseCaisse,
      estFinalisee,
      ouvertureCaisseId
    };
  }

  function toTicketData(formaterMontant = montant => `${montant} ${deviseCaisse}`) {
    const paiementsPositifs = paiements.filter(p => Number(p.montant) > 0);

    return {
      id,
      codeBarre,
      scannableCodebarre,
      date,
      totalFormate: formaterMontant(getTotal()),

      lignes: lignes.map(ligne => ({
        produitNom: ligne.produit.nom,
        quantite: ligne.quantite,
        prixUnitaireFormate: formaterMontant(ligne.produit.prix),
        sousTotalFormate: formaterMontant(ligne.sousTotal)
      })),

      paiements: paiementsPositifs.map(paiement => {
        const prefixe = String(paiement.mode).toUpperCase();
        const base = `${prefixe} : ${formaterMontant(paiement.montant)}`;

        const detailDevise =
          paiement.devise &&
          paiement.devise !== deviseCaisse &&
          paiement.montantOriginal != null
            ? ` (${paiement.montantOriginal} ${paiement.devise})`
            : "";

        return {
          libelle: `${base}${detailDevise}`
        };
      }),

      totalEncaisseFormate: formaterMontant(getTotalEncaisse()),
      renduFormate: getTotalRendu() > 0
        ? formaterMontant(getTotalRendu())
        : null
    };
  }

  return {
    id,
    codeBarre,
    scannableCodebarre,
    date,
    tauxChangeId,
    caisseId,
    nomCaisse,
    get deviseCaisse() {
      return deviseCaisse;
    },
    set deviseCaisse(val) {
      if (val) deviseCaisse = val;
    },
    get lignes() {
      return lignes;
    },
    get paiements() {
      return paiements;
    },
    get total() {
      return getTotal();
    },
    get totalPaye() {
      return getTotalPaye();
    },
    get totalEncaisse() {
      return getTotalEncaisse();
    },
    get totalRendu() {
      return getTotalRendu();
    },
    get resteAPayer() {
      return getResteAPayer();
    },
    get aRendre() {
      return getARendre();
    },
    get nombreArticles() {
      return getNombreArticles();
    },
    toTicketData,
    ajouterProduit,
    modifierQuantite,
    ajouterPaiement,
    supprimerPaiement,
    toDto,
    setOuvertureCaisseId,
  };
}
