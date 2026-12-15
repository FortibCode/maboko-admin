'use client';

import { useCallback, useEffect, useState } from 'react';
import { Coquille } from '@/components/Coquille';
import { BarreOutils, Segmente } from '@/components/Filtres';
import { Chargement, EtatErreur, EtatVide } from '@/components/Etats';
import { Pastille } from '@/components/Pastille';
import { ModalRefus } from '@/components/ModalRefus';
import { Modal, Alerte } from '@/components/Modal';
import { api, ApiError } from '@/lib/api';
import { date } from '@/lib/format';
import type { BoutiqueAdmin } from '@/lib/types';

/** Réponse de /admin/boutiques : pagination Laravel à plat. */
type PageBoutiques = { data: BoutiqueAdmin[]; current_page: number; last_page: number; total: number };

type Onglet = 'en_attente' | 'valide' | 'rejete';

const SUGGESTIONS_REFUS = [
  'Nom ou logo inapproprié.',
  'Adresse ou quartier introuvable.',
  'Numéro de téléphone injoignable.',
  'Activité sans rapport avec les matériaux ou le bâtiment.',
  'Fiche incomplète : ajoutez une description et des horaires.',
];

const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'] as const;

/** « Lun–Ven 08:00–18:00 » si les horaires sont identiques, sinon le nombre de jours ouverts. */
function resumeHoraires(horaires: BoutiqueAdmin['horaires']): string {
  if (!horaires) return 'Horaires non renseignés';
  const ouverts = JOURS.filter((j) => horaires[j]);
  if (ouverts.length === 0) return 'Horaires non renseignés';
  const plages = new Set(ouverts.map((j) => `${horaires[j]!.ouverture}–${horaires[j]!.fermeture}`));
  if (plages.size === 1) return `${ouverts.length} j/7 · ${[...plages][0]}`;
  return `${ouverts.length} jours ouverts par semaine`;
}

export default function PageBoutiques() {
  const [onglet, setOnglet] = useState<Onglet>('en_attente');
  const [recherche, setRecherche] = useState('');
  const [boutiques, setBoutiques] = useState<BoutiqueAdmin[]>();
  const [page, setPage] = useState(1);
  const [derniere, setDerniere] = useState(1);
  const [total, setTotal] = useState(0);
  const [erreur, setErreur] = useState<string>();
  const [enCours, setEnCours] = useState<number>();

  const [decision, setDecision] = useState<{ boutique?: BoutiqueAdmin; type?: 'valide' | 'rejete' }>({});
  const [alerte, setAlerte] = useState<{
    ouvert: boolean;
    type?: 'succes' | 'danger';
    titre: string;
    message: string;
  }>({ ouvert: false, titre: '', message: '' });

  const charger = useCallback(async () => {
    setErreur(undefined);
    try {
      const reponse = await api.get<PageBoutiques>('/admin/boutiques', {
        statut: onglet,
        q: recherche.trim() || undefined,
        page: String(page),
      });
      setBoutiques(reponse.data);
      setDerniere(reponse.last_page);
      setTotal(reponse.total);
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : 'Chargement impossible.');
    }
  }, [onglet, recherche, page]);

  useEffect(() => {
    // La recherche attend la fin de la frappe avant d'interroger l'API.
    const minuterie = setTimeout(charger, recherche ? 350 : 0);
    return () => clearTimeout(minuterie);
  }, [charger, recherche]);

  const changerOnglet = (valeur: Onglet) => {
    setOnglet(valeur);
    setPage(1);
    setBoutiques(undefined);
  };

  const confirmer = async (motif?: string) => {
    const { boutique, type } = decision;
    if (!boutique || !type) return;
    setDecision({});
    setEnCours(boutique.id);
    try {
      await api.post(`/admin/boutiques/${boutique.id}/validation`, { decision: type, motif });
      await charger();
      setAlerte({
        ouvert: true,
        type: 'succes',
        titre: type === 'valide' ? 'Boutique validée' : 'Boutique refusée',
        message: type === 'valide'
          ? `${boutique.nom} est maintenant visible de tous : fil, profil et espace Boutiques.`
          : `${boutique.nom} n'est plus visible. Motif transmis : ${motif}`,
      });
    } catch (e) {
      setAlerte({ ouvert: true, type: 'danger', titre: 'Erreur', message: e instanceof ApiError ? e.message : 'Opération impossible.' });
    } finally {
      setEnCours(undefined);
    }
  };

  const enAttente = onglet === 'en_attente' ? total : undefined;

  return (
    <>
      <Coquille
        titre="Boutiques"
        description="Validation des boutiques créées par les artisans : une boutique validée est visible de tous"
        actions={enAttente ? <span className="pastille-attente">{enAttente} en attente</span> : undefined}
      >
        <BarreOutils>
          <Segmente<Onglet>
            valeur={onglet}
            onChange={changerOnglet}
            options={[
              { valeur: 'en_attente', libelle: 'En attente', compte: enAttente },
              { valeur: 'valide', libelle: 'Validées' },
              { valeur: 'rejete', libelle: 'Refusées' },
            ]}
          />
          <input
            type="search"
            value={recherche}
            onChange={(e) => {
              setRecherche(e.target.value);
              setPage(1);
            }}
            placeholder="Nom, catégorie, quartier, téléphone…"
            className="champ ml-auto w-[300px]"
          />
        </BarreOutils>

        {erreur ? (
          <EtatErreur message={erreur} onReessayer={charger} />
        ) : !boutiques ? (
          <Chargement />
        ) : boutiques.length === 0 ? (
          <EtatVide
            titre={onglet === 'en_attente' ? 'Aucune boutique en attente' : 'Aucune boutique'}
            message={onglet === 'en_attente' ? 'Toutes les demandes ont été traitées.' : 'Aucune boutique ne correspond.'}
          />
        ) : (
          <div>
            <div className="tableau-conteneur overflow-x-auto">
              <table className="w-full min-w-[960px]">
                <thead className="tableau-entete">
                  <tr>
                    <th className="tableau-th">Boutique</th>
                    <th className="tableau-th">Propriétaire</th>
                    <th className="tableau-th">Adresse & contact</th>
                    <th className="tableau-th">Horaires</th>
                    <th className="tableau-th">Statut</th>
                    <th className="tableau-th text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {boutiques.map((b) => (
                    <tr key={b.id} className="tableau-tr">
                      <td className="tableau-td">
                        <div className="flex items-center gap-3.5">
                          {b.logoUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={b.logoUrl} alt="" className="h-11 w-11 rounded-full object-cover" />
                          ) : (
                            <div className="avatar h-11 w-11 text-[13px]">{b.nom.slice(0, 2).toUpperCase()}</div>
                          )}
                          <div className="min-w-0 max-w-[260px] space-y-1">
                            <p className="cellule-titre truncate">{b.nom}</p>
                            <p className="cellule-sous">{b.categorie ?? 'Catégorie non précisée'}</p>
                            {b.description && (
                              <p className="cellule-meta line-clamp-2" title={b.description}>{b.description}</p>
                            )}
                            <p className="cellule-meta">
                              {b.matricule && <span className="cellule-code mr-2">{b.matricule}</span>}
                              Créée le {date(b.creeLe)}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="tableau-td">
                        {b.proprietaire ? (
                          <div className="space-y-1">
                            <p className="cellule-titre">{b.proprietaire.nomComplet || 'Artisan'}</p>
                            {b.proprietaire.matricule && <p className="cellule-code">{b.proprietaire.matricule}</p>}
                          </div>
                        ) : (
                          <span className="cellule-meta">Inconnu</span>
                        )}
                      </td>

                      <td className="tableau-td">
                        <div className="space-y-1">
                          <p className="cellule-sous">
                            {[b.quartier, b.ville].filter(Boolean).join(', ') || 'Quartier non précisé'}
                          </p>
                          {b.adresse && <p className="cellule-meta">{b.adresse}</p>}
                          {b.telephone && <p className="cellule-meta">Tél. {b.telephone}</p>}
                          {b.whatsapp && <p className="cellule-meta">WhatsApp {b.whatsapp}</p>}
                        </div>
                      </td>

                      <td className="tableau-td">
                        <div className="space-y-1">
                          <p className="cellule-sous">{resumeHoraires(b.horaires)}</p>
                          <p className="cellule-meta">{b.livraison ? 'Livraison possible' : 'Sans livraison'}</p>
                        </div>
                      </td>

                      <td className="tableau-td">
                        <div className="flex flex-col items-start gap-1.5">
                          <Pastille statut={b.statutValidation} />
                          {b.archive && <span className="cellule-meta">Retirée par l’artisan</span>}
                          {b.statutValidation === 'rejete' && b.motifRefus && (
                            <p className="cellule-meta max-w-[220px]" title={b.motifRefus}>Motif : {b.motifRefus}</p>
                          )}
                        </div>
                      </td>

                      <td className="tableau-td">
                        <div className="flex items-center justify-end gap-2">
                          {b.statutValidation !== 'valide' && (
                            <button
                              type="button"
                              title="Valider la boutique"
                              disabled={enCours === b.id}
                              onClick={() => setDecision({ boutique: b, type: 'valide' })}
                              className="bouton-icon-succes"
                            >
                              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <polyline points="20 6 9 17 4 12" />
                              </svg>
                            </button>
                          )}
                          {b.statutValidation !== 'rejete' && (
                            <button
                              type="button"
                              title={b.statutValidation === 'valide' ? 'Retirer la boutique' : 'Refuser la boutique'}
                              disabled={enCours === b.id}
                              onClick={() => setDecision({ boutique: b, type: 'rejete' })}
                              className="bouton-icon-danger"
                            >
                              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                              </svg>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {derniere > 1 && (
              <div className="mt-4 flex items-center justify-end gap-3 text-sm">
                <button type="button" className="bouton-secondaire" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Précédent
                </button>
                <span>Page {page} sur {derniere}</span>
                <button type="button" className="bouton-secondaire" disabled={page >= derniere} onClick={() => setPage((p) => p + 1)}>
                  Suivant
                </button>
              </div>
            )}
          </div>
        )}
      </Coquille>

      <ModalRefus
        ouvert={decision.type === 'rejete'}
        titre={`${decision.boutique?.statutValidation === 'valide' ? 'Retirer' : 'Refuser'} la boutique ${decision.boutique?.nom ?? ''}`}
        suggestions={SUGGESTIONS_REFUS}
        onConfirmer={(motif) => confirmer(motif)}
        onAnnuler={() => setDecision({})}
      />

      <Modal
        ouvert={decision.type === 'valide'}
        type="succes"
        titre="Valider cette boutique ?"
        message={`${decision.boutique?.nom ?? ''} sera visible de tous : ses publications dans le fil, son profil et l'espace Boutiques de l'accueil.`}
        libelleBoutonOk="Valider"
        onConfirmer={() => confirmer()}
        onAnnuler={() => setDecision({})}
      />

      <Alerte
        ouvert={alerte.ouvert}
        type={alerte.type}
        titre={alerte.titre}
        message={alerte.message}
        onFermer={() => setAlerte((prev) => ({ ...prev, ouvert: false }))}
      />
    </>
  );
}
