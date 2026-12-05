export function formaterMontantDevise(montant, devise = "XOF", formaterNombre = null) {
  const deviseFinale = devise || "XOF";
  const valeurNumerique = Number(montant ?? 0);

  if (typeof formaterNombre === "function") {
    return `${formaterNombre(valeurNumerique)} ${deviseFinale}`;
  }

  return `${valeurNumerique.toLocaleString("fr-FR")} ${deviseFinale}`;
}

export function formaterLibellePaiement(paiement, deviseCaisse = "XOF", formaterNombre = null) {
  if (!paiement) return "";

  const estRendu = Number(paiement.montant) < 0;
  const modeMaj = String(paiement.mode || "").toUpperCase();
  const prefixe = estRendu ? `RENDU ${modeMaj}` : modeMaj;
  const montantFormate = formaterMontantDevise(paiement.montant, deviseCaisse, formaterNombre);

  if (paiement.devise && paiement.devise !== deviseCaisse && paiement.montantOriginal != null) {
    return `${prefixe} : ${montantFormate} (${paiement.montantOriginal} ${paiement.devise})`;
  }

  return `${prefixe} : ${montantFormate}`;
}