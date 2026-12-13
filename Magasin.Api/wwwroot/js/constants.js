// wwwroot/js/constants.js
export const Roles = {
    ADMIN: "Admin",
    CAISSIER: "Caissier",
    MAGASINIER: "Magasinier"
};

export const RolesList = [
    { value: Roles.ADMIN, label: "Administrateur" },
    { value: Roles.CAISSIER, label: "Caissier" },
    { value: Roles.MAGASINIER, label: "Magasinier" }
];

export const DEVISE_PAR_DEFAUT = "XOF";
export const CLE_SESSION_CAISSE = "magasin.sessionCaisseActive";
export const EVENEMENT_POT_COMMUN_REPRENDRE = "pot-commun:reprendre";