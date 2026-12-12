import { createVenteModel } from "../model/venteModel.js";
import { formaterMontantDevise, formaterLibellePaiement } from "../formatage.js";
import { DEVISE_PAR_DEFAUT } from "../constants.js";
import { CLE_SESSION_CAISSE } from "../constants.js";

export function createCaisseVM() {
  let deviseCaisse = DEVISE_PAR_DEFAUT;
  let vente = createVenteModel({ deviseCaisse });

  function getOuvertureCaisseId() {
  try {
    const session = JSON.parse(sessionStorage.getItem(CLE_SESSION_CAISSE));
    return session?.ouvertureId ?? null;
  } catch {
    return null;
  }
}

  function formaterMontant(montant, devise = vente.deviseCaisse) {
      return formaterMontantDevise(montant, devise);
  }

  function formaterPaiement(paiement, devise = vente.deviseCaisse) {
      return formaterLibellePaiement(paiement, devise);
  }

  function getDevise() {
    return deviseCaisse;
  }

  function setDevise(devise) {
    deviseCaisse = devise || DEVISE_PAR_DEFAUT;
    vente.deviseCaisse = deviseCaisse;
  }

  function formatMontant(montant) { /* ça il faut pu faut remplacer ou utiliser formaterMontantDevise */
    return formaterMontantDevise(montant, deviseCaisse);
  }

  function getVente() {
    return vente;
  }

  function setVente(source) {
    vente = createVenteModel({
      ...source,
      deviseCaisse: source?.deviseCaisse || deviseCaisse
    });
  }

  function reinitialiser() {
    vente = createVenteModel({ deviseCaisse });
  }

  async function chargerProduit(codeBarre) {
    return apiCall(`/api/produits/${encodeURIComponent(codeBarre)}`);
  }

  async function chargerProduitParId(produitId) {
    return apiCall(`/api/produits/id/${produitId}`);
  }

  async function chargerVente(venteId) {
    return apiCall(`/api/ventes/${venteId}`);
  }

  async function enregistrerVente(estFinalisee = true, rendu = 0) {
     vente.setOuvertureCaisseId(getOuvertureCaisseId());

    return apiCall("/api/ventes", {
      method: "POST",
      body: JSON.stringify(vente.toDto(estFinalisee, rendu))
    });
  }

  async function chargerDeviseCaisse() {
    try {
      const response = await fetch("/api/caisse/devise");
      if (!response.ok) {
        setDevise(DEVISE_PAR_DEFAUT);
        return deviseCaisse;
      }

      const data = await response.json();
      const deviseChargee = data.deviseCaisse || data.DeviseCaisse || DEVISE_PAR_DEFAUT;
      setDevise(deviseChargee);
      return deviseCaisse;
    } catch {
      setDevise(DEVISE_PAR_DEFAUT);
      return deviseCaisse;
    }
  }

  function synchroniserPotCommun() {
    if (!window.potCommun) return;

    if (vente.lignes.length === 0) {
      window.potCommun.chargerVente(null);
      return;
    }

    window.potCommun.chargerVente(
      vente.toDto(false),
      {
        openDrawer: false,
        label: `Joint au message : Vente en cours (${formatMontant(vente.total)})`
      }
    );
  }

  return {
    getVente,
    setVente,
    reinitialiser,
    getDevise,
    setDevise,
    formatMontant,
    chargerProduit,
    chargerProduitParId,
    chargerVente,
    enregistrerVente,
    chargerDeviseCaisse,
    synchroniserPotCommun,
    formaterPaiement,
    formaterMontant
  };
}