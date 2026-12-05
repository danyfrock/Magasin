import { createVenteModel } from "../model/venteModel.js";
import { formaterMontantDevise, formaterLibellePaiement } from "../formatage.js";

export function createHistoriqueVM() {
  let ventes = [];
  let venteSelectionnee = null;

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

  function filtrer({ typePeriode, valeurPeriode, produit }) {
    return ventes.filter(vente => {
      const dateVente = new Date(vente.date);

      if (typePeriode && valeurPeriode) {
        if (typePeriode === "jour") {
          const jour = [
            dateVente.getFullYear(),
            String(dateVente.getMonth() + 1).padStart(2, "0"),
            String(dateVente.getDate()).padStart(2, "0")
          ].join("-");

          if (jour !== valeurPeriode) return false;
        }

        if (typePeriode === "mois") {
          const mois = [
            dateVente.getFullYear(),
            String(dateVente.getMonth() + 1).padStart(2, "0")
          ].join("-");

          if (mois !== valeurPeriode) return false;
        }

        if (typePeriode === "annee") {
          if (String(dateVente.getFullYear()) !== valeurPeriode) return false;
        }
      }

      if (!produit) return true;

      const recherche = produit.toLowerCase();
      return vente.lignes.some(ligne =>
        String(ligne.produit.nom).toLowerCase().includes(recherche)
      );
    });
  }

  function versLignesGrilleVentes(listeVentes) {
    return (listeVentes ?? []).map(vente => ({
      id: vente.id,
      date: vente.date,
      total: vente.total,
      deviseCaisse: vente.deviseCaisse,
      nombreArticles: vente.nombreArticles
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
    formaterMontant
  };
}