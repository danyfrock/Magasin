/**
 * =============================================================================
 * STOCKS VIEW MODEL
 * =============================================================================
 *
 * Structure du fichier (stable, sans numéros de ligne) :
 *
 * 1. Imports
 * 2. Constantes & URLs API
 * 3. Helpers purs (étiquettes)
 * 4. Factory createStocksVM
 *    4.1 État interne
 *    4.2 Accesseurs & projection grille
 *    4.3 Chargements & vérifications API
 *    4.4 Mutations stock
 *    4.5 API publique (return)
 * =============================================================================
 */

// =============================================================================
// 1. Imports
// =============================================================================
import { createStockModel } from "../model/stockModel.js";
import { apiCall, HTTP_METHODES } from "../httpClient.js";

// =============================================================================
// 2. Constantes & URLs API
// =============================================================================
const URLS = {
  STOCKS:               "/api/stocks",
  STOCK_PAR_CODE_BARRE: (codeBarre) => `/api/stocks/codebarre/${encodeURIComponent(codeBarre)}`,
  PRODUIT_PAR_ID:       (produitId) => `/api/produits/id/${produitId}`,
};

// =============================================================================
// 3. Helpers purs (étiquettes)
// =============================================================================
function construireEtiquettes(donneesFiltrees) {
  const etiquettes = [];

  (donneesFiltrees ?? []).forEach(item => {
    const modele = createStockModel(item);
    if (!modele.aDesEtiquettes()) return;

    for (let i = 0; i < modele.quantite; i++) {
      etiquettes.push({
        nom: modele.produitNom,
        codeBarre: modele.codeBarre,
        scannableCodebarre: modele.scannableCodebarre
      });
    }
  });

  return etiquettes;
}

// =============================================================================
// 4. Factory createStocksVM
// =============================================================================
export function createStocksVM() {

  // -------------------------------------------------------------------------
  // 4.1 État interne
  // -------------------------------------------------------------------------
  /** @type {import("../model/stockModel.js").StockModel[]} */
  let stocks = [];

  // -------------------------------------------------------------------------
  // 4.2 Accesseurs & projection grille
  // -------------------------------------------------------------------------
  function getStocks() {
    return stocks;
  }

  function versLignesGrille(listeStocks = stocks) {
    return (listeStocks ?? []).map(s => ({
      id: s.id,
      produitId: s.produitId,
      produitNom: s.produitNom,
      codeBarre: s.codeBarre,
      scannableCodebarre: s.scannableCodebarre,
      quantite: s.quantite
    }));
  }

  // -------------------------------------------------------------------------
  // 4.3 Chargements & vérifications API
  // -------------------------------------------------------------------------
  async function chargerStocks() {
    const data = await apiCall(URLS.STOCKS);
    stocks = Array.isArray(data) ? data.map(createStockModel) : [];
    return stocks;
  }

  async function verifierCodeBarre(codeBarre) {
    return apiCall(URLS.STOCK_PAR_CODE_BARRE(codeBarre));
  }

  async function chargerProduitParId(produitId) {
    return apiCall(URLS.PRODUIT_PAR_ID(produitId));
  }

  // -------------------------------------------------------------------------
  // 4.4 Mutations stock
  // -------------------------------------------------------------------------
  async function mettreAJourStock(codeBarre, quantite) {
    const modele = createStockModel({ codeBarre, quantite });
    return apiCall(URLS.STOCKS, {
      method: HTTP_METHODES.PUT,
      body: JSON.stringify(modele.toDto())
    });
  }

  // -------------------------------------------------------------------------
  // 4.5 API publique
  // -------------------------------------------------------------------------
  return {
    getStocks,
    versLignesGrille,
    chargerStocks,
    verifierCodeBarre,
    mettreAJourStock,
    chargerProduitParId,
    construireEtiquettes
  };
}
