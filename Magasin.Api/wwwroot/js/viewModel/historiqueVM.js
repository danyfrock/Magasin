import { createVenteModel } from "../model/venteModel.js";
import { formaterMontantDevise, formaterLibellePaiement } from "../formatage.js";

export function createHistoriqueVM() {
  let ventes = [];
  let venteSelectionnee = null;
  let caisses = [];

  async function chargerCaisses() {
    caisses = await apiCall("/api/caisse") ?? [];
    return caisses;
  }

  function getCaisses() {
    return caisses;
  }

  function getVentes() {
    return ventes;
  }

  function getVenteSelectionnee() {
    return venteSelectionnee;
  }

  async function chargerVentes() {
    const resultat = await apiCall("/api/ventes");
    ventes = (resultat ?? []).map(vente => createVenteModel(vente));
    return ventes;
  }

  function selectionner(id) {
    if (id == null) {
      venteSelectionnee = null;
      return null;
    }
    venteSelectionnee = ventes.find(v => v.id === id) ?? null;
    return venteSelectionnee;
  }
  
  // --- Filtre 1 : période (jour, mois ou année) ---
  function correspondPeriode(vente, typePeriode, valeurPeriode) {
    if (!typePeriode || !valeurPeriode) return true;

    const dateVente = new Date(vente.date);

    if (typePeriode === "jour") {
      const jour = [
        dateVente.getFullYear(),
        String(dateVente.getMonth() + 1).padStart(2, "0"),
        String(dateVente.getDate()).padStart(2, "0")
      ].join("-");
      return jour === valeurPeriode;
    }

    if (typePeriode === "mois") {
      const mois = [
        dateVente.getFullYear(),
        String(dateVente.getMonth() + 1).padStart(2, "0")
      ].join("-");
      return mois === valeurPeriode;
    }

    if (typePeriode === "annee") {
      return String(dateVente.getFullYear()) === valeurPeriode;
    }

    return true;
  }

  // --- Filtre 2 : nom d'un produit dans les lignes de la vente ---
  function correspondProduit(vente, produit) {
    if (!produit) return true;

    const recherche = produit.trim().toLowerCase();
    if (!recherche) return true;

    return vente.lignes.some(ligne =>
      String(ligne.produit?.nom ?? "").toLowerCase().includes(recherche)
    );
  }

  // --- Filtre 3 : code-barres (de la vente ou d'un produit de la vente) ---
  function correspondCodeBarre(vente, codeBarre) {
    if (!codeBarre) return true;

    const recherche = codeBarre.trim().toLowerCase();
    if (!recherche) return true;

    const matchVente = String(vente.codeBarre ?? "").toLowerCase().includes(recherche);
    const matchLigne = vente.lignes.some(ligne =>
      String(ligne.produit?.codeBarre ?? "").toLowerCase().includes(recherche)
    );

    return matchVente || matchLigne;
  }

  // --- Assemblage : la vente doit passer les 3 filtres ---
function filtrer({ typePeriode, valeurPeriode, produit, codeBarre, caisseId }) {
  return ventes.filter(vente =>
    correspondPeriode(vente, typePeriode, valeurPeriode) &&
    correspondProduit(vente, produit) &&
    correspondCodeBarre(vente, codeBarre) &&
    (!caisseId || String(vente.caisseId) === caisseId)
  );
}

  function versLignesGrilleVentes(listeVentes) {
    return (listeVentes ?? []).map(vente => ({
      id: vente.id,
      date: vente.date,
      total: vente.total,
      deviseCaisse: vente.deviseCaisse,
      nombreArticles: vente.nombreArticles,
      caisseId: vente.caisseId,
      nomCaisse: vente.nomCaisse,
      libelleCaisse: vente.caisseId != null
        ? `${vente.caisseId}: ${vente.nomCaisse ?? ""}`
        : "N/A"
    }));
  }

  function formaterMontant(montant, devise = venteSelectionnee?.deviseCaisse) {
    return formaterMontantDevise(montant, devise);
  }

  function formaterPaiement(paiement, devise = venteSelectionnee?.deviseCaisse) {
    return formaterLibellePaiement(paiement, devise);
  }


  function synchroniserPotCommun(openDrawer = false) {
    if (!window.potCommun) return;

    if (!venteSelectionnee) {
      window.potCommun.chargerVente(null);
      return;
    }

    window.potCommun.chargerVente(
      venteSelectionnee.toDto(false),
      {
        openDrawer,
        label: `Joint au message : Vente #${venteSelectionnee.id} (${venteSelectionnee.total} ${venteSelectionnee.deviseCaisse})`
      }
    );
  }

  return {
    getVentes,
    getVenteSelectionnee,
    chargerVentes,
    selectionner,
    filtrer,
    versLignesGrilleVentes,
    synchroniserPotCommun,
    formaterPaiement,
    formaterMontant,
    getCaisses,
    chargerCaisses,
  };
}