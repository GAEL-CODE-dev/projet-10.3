'use strict';

/* Mon Budget — script.js
   Calculateur de budget personnel : ajout / suppression d'opérations,
   calcul des totaux, persistance localStorage, validation des saisies. */

const STORAGE_KEY = 'mon-budget-operations';

/* ---------- Icônes SVG (style Lucide) ---------- */
const ICON_TREND_UP = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/></svg>';
const ICON_TREND_DOWN = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 17 13.5 8.5 8.5 13.5 2 7"/><polyline points="16 17 22 17 22 11"/></svg>';
const ICON_TRASH = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>';

/* ---------- Sélecteurs DOM ---------- */
const form = document.getElementById('operationForm');
const libelleInput = document.getElementById('libelle');
const montantInput = document.getElementById('montant');
const libelleError = document.getElementById('libelleError');
const montantError = document.getElementById('montantError');

const typeIncomeBtn = document.getElementById('typeIncomeBtn');
const typeExpenseBtn = document.getElementById('typeExpenseBtn');

const balanceAmountEl = document.getElementById('balanceAmount');
const totalIncomeEl = document.getElementById('totalIncome');
const totalExpenseEl = document.getElementById('totalExpense');

const historyList = document.getElementById('historyList');
const historyCount = document.getElementById('historyCount');
const emptyState = document.getElementById('emptyState');
const toast = document.getElementById('toast');

/* ---------- État ---------- */
let operations = loadOperations();
let currentType = 'revenu'; // 'revenu' | 'depense'

/* Persistance (localStorage) */
function loadOperations() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error('Impossible de lire les opérations sauvegardées :', err);
    return [];
  }
}

function saveOperations() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(operations));
  } catch (err) {
    console.error('Impossible de sauvegarder les opérations :', err);
    showToast("La sauvegarde a échoué. Vos dernières modifications ne seront pas conservées.");
  }
}

/*  Utilitaires */
function formatMontant(valeur) {
  return valeur.toLocaleString('fr-FR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  });
}

function genererId() {
  return `op_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function libelleGroupeDate(dateIso) {
  const date = new Date(dateIso);
  const aujourdHui = new Date();
  const hier = new Date();
  hier.setDate(aujourdHui.getDate() - 1);

  const memeJour = (a, b) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();

  if (memeJour(date, aujourdHui)) return "Aujourd'hui";
  if (memeJour(date, hier)) return 'Hier';

  return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}

function heureCourte(dateIso) {
  return new Date(dateIso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

let toastTimer = null;
function showToast(message) {
  toast.textContent = message;
  toast.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 2600);
}

/* Sélection du type d'opération (Revenu / Dépense) */
function setType(type) {
  currentType = type;
  const isIncome = type === 'revenu';

  typeIncomeBtn.classList.toggle('is-active', isIncome);
  typeIncomeBtn.setAttribute('aria-checked', String(isIncome));
  typeExpenseBtn.classList.toggle('is-active', !isIncome);
  typeExpenseBtn.setAttribute('aria-checked', String(!isIncome));
}

typeIncomeBtn.addEventListener('click', () => setType('revenu'));
typeExpenseBtn.addEventListener('click', () => setType('depense'));

/* Validation du formulaire */
function validerFormulaire(libelle, montantBrut) {
  let estValide = true;

  // Réinitialisation des erreurs
  libelleError.textContent = '';
  montantError.textContent = '';
  libelleInput.classList.remove('is-invalid');
  montantInput.classList.remove('is-invalid');

  if (libelle.trim().length === 0) {
    libelleError.textContent = 'Le libellé ne peut pas être vide.';
    libelleInput.classList.add('is-invalid');
    estValide = false;
  }

  const montant = Number(montantBrut);
  if (montantBrut.trim() === '' || Number.isNaN(montant)) {
    montantError.textContent = 'Le montant doit être un nombre valide.';
    montantInput.classList.add('is-invalid');
    estValide = false;
  } else if (montant <= 0) {
    montantError.textContent = 'Le montant doit être supérieur à 0.';
    montantInput.classList.add('is-invalid');
    estValide = false;
  }

  return estValide;
}

/*  Soumission du formulaire — ajout d'une opération */
form.addEventListener('submit', (event) => {
  event.preventDefault();

  const libelle = libelleInput.value;
  const montantBrut = montantInput.value;

  if (!validerFormulaire(libelle, montantBrut)) {
    return;
  }

  const nouvelleOperation = {
    id: genererId(),
    libelle: libelle.trim(),
    montant: Math.round(Number(montantBrut) * 100) / 100,
    type: currentType,
    date: new Date().toISOString()
  };

  operations.unshift(nouvelleOperation);
  saveOperations();
  render();

  showToast(
    currentType === 'revenu'
      ? `Revenu « ${nouvelleOperation.libelle} » ajouté.`
      : `Dépense « ${nouvelleOperation.libelle} » ajoutée.`
  );

  form.reset();
  setType(currentType);
  libelleInput.focus();
});

/* Effacer l'erreur dès que l'utilisateur corrige sa saisie */
libelleInput.addEventListener('input', () => {
  if (libelleInput.classList.contains('is-invalid') && libelleInput.value.trim().length > 0) {
    libelleInput.classList.remove('is-invalid');
    libelleError.textContent = '';
  }
});
montantInput.addEventListener('input', () => {
  const montant = Number(montantInput.value);
  if (montantInput.classList.contains('is-invalid') && !Number.isNaN(montant) && montant > 0) {
    montantInput.classList.remove('is-invalid');
    montantError.textContent = '';
  }
});

/* Suppression d'une opération */
function supprimerOperation(id) {
  const operation = operations.find((op) => op.id === id);
  operations = operations.filter((op) => op.id !== id);
  saveOperations();
  render();
  if (operation) {
    showToast(`« ${operation.libelle} » supprimée.`);
  }
}

historyList.addEventListener('click', (event) => {
  const bouton = event.target.closest('.history-item__delete');
  if (!bouton) return;
  supprimerOperation(bouton.dataset.id);
});

/*  Calculs */
function calculerTotaux() {
  let totalRevenus = 0;
  let totalDepenses = 0;

  operations.forEach((op) => {
    if (op.type === 'revenu') totalRevenus += op.montant;
    else totalDepenses += op.montant;
  });

  return {
    totalRevenus,
    totalDepenses,
    solde: totalRevenus - totalDepenses
  };
}

/* Rendu */
function render() {
  const { totalRevenus, totalDepenses, solde } = calculerTotaux();

  balanceAmountEl.textContent = `${formatMontant(solde)}\u00A0FCFA`;
  balanceAmountEl.classList.toggle('is-negative', solde < 0);
  balanceAmountEl.classList.toggle('is-positive', solde > 0);

  totalIncomeEl.textContent = `+${formatMontant(totalRevenus)}\u00A0FCFA`;
  totalExpenseEl.textContent = `-${formatMontant(totalDepenses)}\u00A0FCFA`;

  renderHistorique();
}

function renderHistorique() {
  historyList.innerHTML = '';

  const nbOperations = operations.length;
  historyCount.textContent = nbOperations === 0
    ? '0 opération'
    : `${nbOperations} opération${nbOperations > 1 ? 's' : ''}`;

  emptyState.classList.toggle('is-visible', nbOperations === 0);
  historyList.style.display = nbOperations === 0 ? 'none' : 'flex';

  if (nbOperations === 0) return;

  // Les opérations sont déjà triées, la plus récente en premier (unshift à l'ajout)
  let groupeAffiche = null;

  operations.forEach((op) => {
    const groupe = libelleGroupeDate(op.date);
    if (groupe !== groupeAffiche) {
      const labelGroupe = document.createElement('p');
      labelGroupe.className = 'history-group-label';
      labelGroupe.textContent = groupe;
      historyList.appendChild(labelGroupe);
      groupeAffiche = groupe;
    }

    historyList.appendChild(creerElementOperation(op));
  });
}

function creerElementOperation(op) {
  const isIncome = op.type === 'revenu';

  const item = document.createElement('div');
  item.className = `history-item history-item--${isIncome ? 'income' : 'expense'}`;

  const icon = document.createElement('div');
  icon.className = 'history-item__icon';
  icon.setAttribute('aria-hidden', 'true');
  icon.innerHTML = isIncome ? ICON_TREND_UP : ICON_TREND_DOWN;

  const body = document.createElement('div');
  body.className = 'history-item__body';

  const label = document.createElement('p');
  label.className = 'history-item__label';
  label.textContent = op.libelle;

  const meta = document.createElement('p');
  meta.className = 'history-item__meta';
  meta.textContent = heureCourte(op.date);

  body.appendChild(label);
  body.appendChild(meta);

  const amount = document.createElement('p');
  amount.className = 'history-item__amount';
  amount.textContent = `${isIncome ? '+' : '-'}${formatMontant(op.montant)}\u00A0FCFA`;

  const deleteBtn = document.createElement('button');
  deleteBtn.type = 'button';
  deleteBtn.className = 'history-item__delete';
  deleteBtn.dataset.id = op.id;
  deleteBtn.setAttribute('aria-label', `Supprimer l'opération ${op.libelle}`);
  deleteBtn.innerHTML = ICON_TRASH;

  item.appendChild(icon);
  item.appendChild(body);
  item.appendChild(amount);
  item.appendChild(deleteBtn);

  return item;
}

/* Initialisation */
setType('revenu');
render();