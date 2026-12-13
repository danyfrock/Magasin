/**
 * =============================================================================
 * POT COMMUN VIEW MODEL
 * =============================================================================
 *
 * Structure du fichier (stable, sans numéros de ligne) :
 *
 * 1. Imports
 * 2. Constantes & URLs API
 * 3. Helpers purs (code-barres & requêtes)
 * 4. Factory createPotCommunVM
 *    4.1 État interne
 *    4.2 Chargements API
 *    4.3 Envoi & pièces jointes
 *    4.4 Reprise d'élément
 *    4.5 API publique (return)
 * =============================================================================
 */

// =============================================================================
// 1. Imports
// =============================================================================
import { createPotCommunModel, normaliserMessagePotCommun } from "./../model/potCommunModel.js";
import { apiCall, HTTP_METHODES } from "../httpClient.js";

// =============================================================================
// 2. Constantes & URLs API
// =============================================================================
const URLS = {
  MESSAGES:         "/api/PotCommun",
  PRODUIT_PAR_CODE: (code) => `/api/produits/${encodeURIComponent(code)}`,
};

const REGEX_CODE_BARRE = /^\d{6,14}$/;

const MESSAGES_ERREUR = {
  CHARGEMENT_IMPOSSIBLE:  "Impossible de charger les messages.",
  REPONSE_INVALIDE:       "Réponse invalide du serveur.",
  CONNEXION_IMPOSSIBLE:   "Connexion au Pot commun impossible.",
  UTILISATEUR_INTROUVABLE: "Utilisateur connecté introuvable.",
  ENVOI_IMPOSSIBLE:       "Le message n'a pas pu être envoyé.",
  ERREUR_ENVOI:           "Erreur lors de l'envoi du message.",
};

const MESSAGES_STATUT = {
  PRODUIT_JOINT:    "Produit ajouté en pièce jointe.",
  MESSAGE_ENVOYE:   "Message envoyé.",
};

// =============================================================================
// 3. Helpers purs (code-barres & requêtes)
// =============================================================================
function estCodeBarreCandidat(texte) {
  return REGEX_CODE_BARRE.test(String(texte || "").trim());
}

async function fetchJsonAvecCredentials(url, options = {}) {
  return fetch(url, {
    credentials: "include",
    ...options
  });
}

// =============================================================================
// 4. Factory createPotCommunVM
// =============================================================================
export function createPotCommunVM({ getCurrentUserId } = {}) {

  // -------------------------------------------------------------------------
  // 4.1 État interne
  // -------------------------------------------------------------------------
  const model = createPotCommunModel();
  let isRefreshing = false;

  // -------------------------------------------------------------------------
  // 4.2 Chargements API
  // -------------------------------------------------------------------------
  async function fetchProduitByCode(code) {
    try {
      const res = await fetchJsonAvecCredentials(URLS.PRODUIT_PAR_CODE(code));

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
      const response = await fetchJsonAvecCredentials(URLS.MESSAGES);

      if (!response.ok) {
        return {
          ok: false,
          errorMessage: MESSAGES_ERREUR.CHARGEMENT_IMPOSSIBLE
        };
      }

      const items = await response.json();

      if (!Array.isArray(items)) {
        return {
          ok: false,
          errorMessage: MESSAGES_ERREUR.REPONSE_INVALIDE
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
        errorMessage: MESSAGES_ERREUR.CONNEXION_IMPOSSIBLE
      };
    } finally {
      isRefreshing = false;
    }
  }

  // -------------------------------------------------------------------------
  // 4.3 Envoi & pièces jointes
  // -------------------------------------------------------------------------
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
      statusMessage: MESSAGES_STATUT.PRODUIT_JOINT
    };
  }

  async function envoyerMessage(texteSaisi) {
    const message = String(texteSaisi || "").trim();

    if (!model.aPieceJointe()) {
      const jointure = await tenterJointureCodeBarre(message);
      if (jointure.handled) {
        return {
          ok: true,
          jointProduitAuto: true,
          clearInput: true,
          statusMessage: jointure.statusMessage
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
        errorMessage: MESSAGES_ERREUR.UTILISATEUR_INTROUVABLE
      };
    }

    try {
      const response = await fetchJsonAvecCredentials(URLS.MESSAGES, {
        method: HTTP_METHODES.POST,
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        return {
          ok: false,
          errorMessage: MESSAGES_ERREUR.ENVOI_IMPOSSIBLE
        };
      }

      model.consommerProduitApresEnvoi();

      return {
        ok: true,
        clearInput: true,
        statusMessage: MESSAGES_STATUT.MESSAGE_ENVOYE
      };
    } catch (error) {
      console.error("Erreur d'envoi au Pot commun :", error);

      return {
        ok: false,
        errorMessage: MESSAGES_ERREUR.ERREUR_ENVOI
      };
    }
  }

  // -------------------------------------------------------------------------
  // 4.4 Reprise d'élément
  // -------------------------------------------------------------------------
  function construirePayloadReprendre(item) {
    const normalise = normaliserMessagePotCommun(item);

    return {
      produitId: normalise.produitId ?? undefined,
      venteId: normalise.venteId ?? undefined,
      item: normalise
    };
  }

  // -------------------------------------------------------------------------
  // 4.5 API publique
  // -------------------------------------------------------------------------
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
