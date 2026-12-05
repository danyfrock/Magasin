import { createStockModel } from "../model/stockModel.js";

export function createStocksVM() {
  /** @type {import("../model/stockModel.js").StockModel[]} */
  let stocks = [];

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

  async function chargerStocks() {
    const data = await apiCall("/api/stocks");
    stocks = Array.isArray(data) ? data.map(createStockModel) : [];
    return stocks;
  }

  async function verifierCodeBarre(codeBarre) {
    return apiCall(`/api/stocks/codebarre/${encodeURIComponent(codeBarre)}`);
  }

  async function mettreAJourStock(codeBarre, quantite) {
    const modele = createStockModel({ codeBarre, quantite });
    return apiCall("/api/stocks", {
      method: "PUT",
      body: JSON.stringify(modele.toDto())
    });
  }

  async function chargerProduitParId(produitId) {
    return apiCall(`/api/produits/id/${produitId}`);
  }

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