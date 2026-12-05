
import { createPotCommunModel, normaliserMessagePotCommun } from "./../model/potCommunModel.js";

const API_BASE = "/api/PotCommun";

export function createPotCommunVM({ getCurrentUserId } = {}) {
  const model = createPotCommunModel();
  let isRefreshing = false;

  function estCodeBarreCandidat(texte) {
    return /^\d{6,14}$/.test(String(texte || "").trim());
  }

  async function fetchProduitByCode(code) {
    try {
      const res = await fetch(`/api/produits/${encodeURIComponent(code)}`, {
        credentials: "include"
      });

      if (!res.ok) return null;

      const produit = await res.json();
      return produit?.id ? produit : null;
    } catch (error) {
      console.error("Erreur lors de la recherche du produit par code-barres :", error);
      return null;
    }
  }

  async function chargerMessages() {
    if (isRefreshing) return { skipped: true };

    isRefreshing = true;

    try {
      const response = await fetch(API_BASE, {
        credentials: "include"
      });

      if (!response.ok) {
        return {
          ok: false,
          errorMessage: "Impossible de charger les messages."
        };
      }

      const items = await response.json();

      if (!Array.isArray(items)) {
        return {
          ok: false,
          errorMessage: "Réponse invalide du serveur."
        };
      }

      return {
        ok: true,
        items: items.map(normaliserMessagePotCommun)
      };
    } catch (error) {
      console.error("Erreur de chargement du Pot commun :", error);

      return {
        ok: false,
        errorMessage: "Connexion au Pot commun impossible."
      };
    } finally {
      isRefreshing = false;
    }
  }

  async function envoyerMessage(texteSaisi) {
    const message = String(texteSaisi || "").trim();

    if (
      !model.aVenteActiveOuJointe() &&
      !model.aPieceJointe() &&
      estCodeBarreCandidat(message)
    ) {
      const produit = await fetchProduitByCode(message);

      if (produit) {
        model.chargerProduit(produit);

        return {
          ok: true,
          jointProduitAuto: true,
          clearInput: true,
          statusMessage: "Produit ajouté en pièce jointe."
        };
      }
    }

    const payload = model.construirePayloadEnvoi(getCurrentUserId?.(), message);

    if (!payload) {
      return {
        ok: false,
        ignored: true
      };
    }

    if (!payload.utilisateurId) {
      return {
        ok: false,
        errorMessage: "Utilisateur connecté introuvable."
      };
    }

    try {
      const response = await fetch(API_BASE, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        credentials: "include",
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        return {
          ok: false,
          errorMessage: "Le message n'a pas pu être envoyé."
        };
      }

      model.consommerProduitApresEnvoi();

      return {
        ok: true,
        clearInput: true,
        statusMessage: "Message envoyé."
      };
    } catch (error) {
      console.error("Erreur d'envoi au Pot commun :", error);

      return {
        ok: false,
        errorMessage: "Erreur lors de l'envoi du message."
      };
    }
  }

  async function tenterJointureCodeBarre(texte) {
    if (!estCodeBarreCandidat(texte) || model.aVenteActiveOuJointe()) {
      return { handled: false };
    }

    const produit = await fetchProduitByCode(texte);

    if (!produit) {
      return { handled: false };
    }

    model.chargerProduit(produit);

    return {
      handled: true,
      statusMessage: "Produit ajouté en pièce jointe."
    };
  }

  function construirePayloadReprendre(item) {
    const normalise = normaliserMessagePotCommun(item);

    return {
      produitId: normalise.produitId ?? undefined,
      venteId: normalise.venteId ?? undefined,
      item: normalise
    };
  }

  return {
    estCodeBarreCandidat,
    tenterJointureCodeBarre,
    chargerProduit: model.chargerProduit,
    chargerVente: model.chargerVente,
    retirerPieceJointe: model.retirerPieceJointe,
    clear: model.clear,
    aVenteActiveOuJointe: model.aVenteActiveOuJointe,
    getLibellePieceJointe: model.getLibellePieceJointe,
    chargerMessages,
    envoyerMessage,
    construirePayloadReprendre
  };
}
