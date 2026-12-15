/** Formes renvoyées par l'API d'administration. */

export type Pagination<T> = {
  data: T[];
  meta?: { current_page: number; last_page: number; total: number };
  links?: unknown;
};

export type TableauDeBord = {
  indicateurs: {
    missionsActives: number;
    coursesActives: number;
    utilisateurs: number;
    nouveauxUtilisateurs7j: number;
    artisansActifs: number;
    artisansTotal: number;
    chauffeursEnLigne: number;
    chauffeursTotal: number;
    revenusMois: number;
    revenusTotal: number;
    commissionsMois: number;
    abonnementsActifs: number;
  };
  activite: { jour: string; inscriptions: number; demandes: number; courses: number }[];
  aTraiter: {
    signalements: number;
    artisansAValider: number;
    chauffeursAValider: number;
    boutiquesAValider?: number;
    identitesAVerifier: number;
    litigesOuverts: number;
    justifications?: number;
    coursesNonTerminees?: number;
  };
};

export type ArtisanAdmin = {
  id: number;
  utilisateurId: number;
  nomComplet: string;
  email: string;
  telephone: string;
  specialite: string;
  metiers?: string[];
  badges?: string[];
  statutValidation: 'en_attente' | 'valide' | 'rejete';
  motifRefus?: string | null;
  compteSuspendu: boolean;
  noteMoyenne: number;
  nbAvis: number;
  nbMissionsTerminees: number;
  plan: string;
  derniereConnexion: string | null;
  inscritLe: string | null;
};

export type BoutiqueAdmin = {
  id: number;
  utilisateurId: number;
  matricule: string | null;
  nom: string;
  logoUrl: string | null;
  categorie: string | null;
  description: string | null;
  ville: string | null;
  quartier: string | null;
  adresse: string | null;
  telephone: string | null;
  whatsapp: string | null;
  horaires: Record<string, { ouverture: string; fermeture: string } | null> | null;
  livraison: boolean;
  statutValidation: 'en_attente' | 'valide' | 'rejete';
  motifRefus: string | null;
  archive: boolean;
  proprietaire: { id: number; nomComplet: string; matricule: string | null } | null;
  creeLe: string | null;
};

export type ChauffeurAdmin = {
  id: number;
  utilisateurId: number;
  nomComplet: string;
  email: string;
  telephone: string;
  typeVehicule: string;
  vehicule: string;
  plaque: string;
  permis: string;
  permisCategories: string | null;
  statutValidation: 'en_attente' | 'valide' | 'rejete';
  motifRefus?: string | null;
  compteSuspendu: boolean;
  enLigne: boolean;
  nbCoursesTerminees: number;
  inscritLe: string | null;
};

export type Signalement = {
  id: number;
  motif: string;
  type: 'post' | 'user';
  cibleId: string;
  contenu: { description?: string; image?: string; auteur?: string; nom?: string; email?: string } | null;
  contenuSupprime: boolean;
  signalePar?: string;
  statut: string;
  signaleLe: string | null;
};

export type Verification = {
  id: number;
  utilisateur: { id: number; nomComplet: string; email: string; telephone: string; role: string };
  typePiece: string;
  statut: string;
  motifRejet: string | null;
  deposeeLe: string | null;
  pieces: Record<string, string>;
};

export type Litige = {
  id: number;
  motif: string;
  description: string;
  statut: string;
  auteur: string | null;
  assigneA: string | null;
  resolution: string | null;
  ouvertLe: string | null;
};

export type Finances = {
  periode: { debut: string; fin: string };
  revenus: {
    total: number;
    nbTransactions: number;
    parOperateur: { operateur: string; nombre: number; total: number }[];
  };
  commissions: { total: number; parType: Record<string, number> };
  repartitionAbonnements: {
    plan: string;
    slug: string;
    nombre: number;
    revenuMensuelTheorique: number;
    part: number;
  }[];
  echecs: { nombre: number; montant: number };
};

// ═══════════════════════════════════════════════════════════════════════
// MUSÉE DU SAVOIR-FAIRE
// ═══════════════════════════════════════════════════════════════════════

/** Une entrée validée du musée du savoir-faire. */
export type MuseeArtisan = {
  id: number;
  artisanId: number;
  nomComplet: string;
  avatarUrl: string | null;
  ville: string | null;
  quartier: string | null;
  specialite: string | null;
  bio: string | null;
  zoneIntervention: string | null;
  noteMoyenne: number;
  nbMissionsTerminees: number;
  metiers: { nom: string; slug: string }[];
  ordre: number;
  valideAt: string | null;
};

/** Candidat proposé au musée, en attente de validation admin. */
export type MuseeCandidat = {
  id: number;
  artisanId: number;
  nomComplet: string;
  avatarUrl: string | null;
  ville: string | null;
  quartier: string | null;
  specialite: string | null;
  noteMoyenne: number;
  nbMissionsTerminees: number;
  statut: 'candidat' | 'ignore' | 'banni';
};

/** Réponse de l'API admin pour la page musée. */
export type MuseeAdminResponse = {
  aProposer: MuseeCandidat[];
  valides: MuseeArtisan[];
};