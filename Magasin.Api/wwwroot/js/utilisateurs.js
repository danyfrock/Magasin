/**
 * =============================================================================
 * GESTION DES UTILISATEURS
 * =============================================================================
 *
 * Structure du fichier (stable, sans numéros de ligne) :
 *
 * 1. Constantes & sélecteurs DOM
 * 2. Suppression & création d'utilisateur
 * 3. Grille Tabulator & initialisation
 * =============================================================================
 */

// =============================================================================
// 1. Constantes & sélecteurs DOM
// =============================================================================
const ENDPOINT_USERS = "/api/users";
const SELECTEUR_TABLE_USERS = "#users-table";
const CLASSE_BOUTON_SUPPRIMER = "delete-btn";
const ATTRIBUT_DATA_ID = "data-id";
const MESSAGE_CONFIRMER_SUPPRESSION = "Voulez-vous vraiment supprimer cet utilisateur ?";
const MESSAGE_CREATION_SUCCES = "Utilisateur créé avec succès !";

const dom = {
  tableUsers:  document.querySelector(SELECTEUR_TABLE_USERS),
  formCreate:  document.getElementById("create-user-form"),
  errorDiv:    document.getElementById("create-error"),
  newUsername: document.getElementById("new-username"),
  newPassword: document.getElementById("new-password"),
  newRole:     document.getElementById("new-role"),
};

// =============================================================================
// 2. Suppression & création d'utilisateur
// =============================================================================
async function supprimerUtilisateur(id, table) {
  try {
    const response = await fetch(`${ENDPOINT_USERS}/${id}`, {
      method: "DELETE"
    });

    if (response.ok) {
      table.deleteRow(id);
    } else {
      const err = await response.json();
      alert(err.message || "Impossible de supprimer l'utilisateur.");
    }
  } catch (ex) {
    console.error(ex);
    alert("Erreur technique lors de la suppression.");
  }
}

async function gererSoumissionCreation(event, table) {
  event.preventDefault();
  if (dom.errorDiv) dom.errorDiv.textContent = "";

  const username = dom.newUsername?.value.trim() ?? "";
  const password = dom.newPassword?.value ?? "";
  const role = dom.newRole?.value ?? "";

  try {
    const response = await fetch(ENDPOINT_USERS, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        username,
        password,
        role
      })
    });

    if (response.ok) {
      dom.formCreate?.reset();
      table.setData();
      alert(MESSAGE_CREATION_SUCCES);
    } else {
      const err = await response.json();
      if (dom.errorDiv) {
        dom.errorDiv.textContent = err.message || "Erreur lors de la création.";
      }
    }
  } catch (ex) {
    console.error(ex);
    if (dom.errorDiv) {
      dom.errorDiv.textContent = "Erreur technique de communication avec le serveur.";
    }
  }
}

// =============================================================================
// 3. Grille Tabulator & initialisation
// =============================================================================
function initialiserGrilleUtilisateurs() {
  if (!dom.tableUsers) return null;

  return new Tabulator(dom.tableUsers, {
    layout: "fitColumns",
    placeholder: "Chargement des utilisateurs...",
    ajaxURL: ENDPOINT_USERS,
    ajaxConfig: {
      method: "GET",
      headers: {
        "Content-Type": "application/json"
      }
    },
    columns: [
      { formatter: "rownum", width: 60, hozAlign: "center", headerSort: false },
      { title: "Nom d'utilisateur", field: "username", width: 250 },
      { title: "Rôle", field: "role", width: 180 },
      {
        title: "Doit changer mdp",
        field: "doitChangerMotDePasse",
        formatter: "tickCross",
        hozAlign: "center",
        width: 160
      },
      {
        title: "Actions",
        field: "id",
        formatter: cell => {
          const id = cell.getValue();
          return `<button class="action-btn btn-supprimer ${CLASSE_BOUTON_SUPPRIMER}" ${ATTRIBUT_DATA_ID}="${id}">Supprimer</button>`;
        },
        hozAlign: "center",
        headerSort: false,
        cellClick: async (e, _cell) => {
          if (e.target.classList.contains(CLASSE_BOUTON_SUPPRIMER)) {
            const userId = e.target.getAttribute(ATTRIBUT_DATA_ID);
            if (confirm(MESSAGE_CONFIRMER_SUPPRESSION)) {
              await supprimerUtilisateur(userId, table);
            }
          }
        }
      }
    ]
  });
}

let table = null;

document.addEventListener("DOMContentLoaded", () => {
  table = initialiserGrilleUtilisateurs();

  if (table && dom.formCreate) {
    dom.formCreate.addEventListener("submit", event => {
      void gererSoumissionCreation(event, table);
    });
  }
});
