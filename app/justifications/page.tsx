'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Coquille } from '@/components/Coquille';
import { BarreOutils, Segmente } from '@/components/Filtres';
import { Chargement, EtatErreur, EtatVide } from '@/components/Etats';
import { Alerte } from '@/components/Modal';
import { api, ApiError } from '@/lib/api';
import { date } from '@/lib/format';

/* -----------------------------------------------------------------------
   Justifications des chauffeurs.
   Quand un chauffeur modifie son profil (nom, photo, coordonnées, véhicule,
   permis), un message automatique lui demande pourquoi dans sa conversation
   de support. L'administrateur lit ici ce qui a changé et sa réponse, lui
   répond au besoin, puis clôt le dossier.
----------------------------------------------------------------------- */

type Statut = 'en_attente' | 'justifiee' | 'traitee';

type Changement = { champ: string; libelle: string; avant: string | null; apres: string | null };

type Modification = {
  id: number;
  statut: Statut;
  chauffeur: {
    id: number | null;
    nomComplet: string;
    matricule: string | null;
    telephone: string | null;
    email: string | null;
    avatarUrl: string | null;
  };
  changements: Changement[];
  justification: string | null;
  justifieeLe: string | null;
  noteAdmin: string | null;
  traiteeLe: string | null;
  creeLe: string | null;
};

type MessageFil = {
  id: number;
  contenu: string | null;
  type: string;
  mediaUrl: string | null;
  deLEquipe: boolean;
  auteur: string;
  envoyeLe: string | null;
};

type Detail = Modification & { traiteePar: string | null; messages: MessageFil[] };

const LIBELLES_STATUT: Record<Statut, string> = {
  en_attente: 'Justification attendue',
  justifiee: 'Justifiée — à examiner',
  traitee: 'Dossier clos',
};

const CLASSES_STATUT: Record<Statut, string> = {
  en_attente: 'pastille-attente',
  justifiee: 'pastille-actif',
  traitee: 'pastille-neutre',
};

/** Champs dont la valeur est une image : on n'affiche pas l'URL brute. */
const CHAMPS_IMAGE = new Set(['avatar_url', 'piece_identite']);

export default function PageJustifications() {
  const [filtre, setFiltre] = useState<'a_traiter' | 'traitee'>('a_traiter');
  const [liste, setListe] = useState<Modification[]>();
  const [compteurs, setCompteurs] = useState<{ enAttente: number; justifiees: number }>();
  const [erreur, setErreur] = useState<string>();
  const [selection, setSelection] = useState<number>();
  const [detail, setDetail] = useState<Detail>();
  const [chargementDetail, setChargementDetail] = useState(false);
  const [reponse, setReponse] = useState('');
  const [note, setNote] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [alerte, setAlerte] = useState<{ ouvert: boolean; type?: 'succes' | 'danger'; titre: string; message: string }>({
    ouvert: false,
    titre: '',
    message: '',
  });
  const finFil = useRef<HTMLDivElement>(null);

  const charger = useCallback(async () => {
    setErreur(undefined);
    try {
      const r = await api.get<{ data: Modification[]; compteurs: { enAttente: number; justifiees: number } }>(
        '/admin/modifications-profil',
        { statut: filtre },
      );
      setListe(r.data);
      setCompteurs(r.compteurs);
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : 'Chargement impossible.');
    }
  }, [filtre]);

  const chargerDetail = useCallback(async (id: number) => {
    setChargementDetail(true);
    try {
      const r = await api.get<{ data: Detail }>(`/admin/modifications-profil/${id}`);
      setDetail(r.data);
    } catch (e) {
      setAlerte({ ouvert: true, type: 'danger', titre: 'Erreur', message: e instanceof ApiError ? e.message : 'Dossier introuvable.' });
    } finally {
      setChargementDetail(false);
    }
  }, []);

  useEffect(() => {
    const minuterie = setTimeout(charger, 0);
    return () => clearTimeout(minuterie);
  }, [charger]);

  useEffect(() => {
    if (selection === undefined) return;
    const minuterie = setTimeout(() => chargerDetail(selection), 0);
    return () => clearTimeout(minuterie);
  }, [selection, chargerDetail]);

  useEffect(() => {
    finFil.current?.scrollIntoView({ block: 'end' });
  }, [detail?.messages.length]);

  const ouvrir = (id: number) => {
    setReponse('');
    setNote('');
    setDetail(undefined);
    setSelection(id);
  };

  const envoyerReponse = async () => {
    if (!detail || !reponse.trim()) return;
    setEnvoi(true);
    try {
      await api.post(`/admin/modifications-profil/${detail.id}/reponse`, { contenu: reponse.trim() });
      setReponse('');
      await chargerDetail(detail.id);
    } catch (e) {
      setAlerte({ ouvert: true, type: 'danger', titre: 'Erreur', message: e instanceof ApiError ? e.message : 'Envoi impossible.' });
    } finally {
      setEnvoi(false);
    }
  };

  const cloturer = async () => {
    if (!detail) return;
    setEnvoi(true);
    try {
      await api.post(`/admin/modifications-profil/${detail.id}/cloture`, { note: note.trim() || null });
      setAlerte({ ouvert: true, type: 'succes', titre: 'Dossier clos', message: `Le dossier de ${detail.chauffeur.nomComplet} est clos.` });
      setSelection(undefined);
      setDetail(undefined);
      await charger();
    } catch (e) {
      setAlerte({ ouvert: true, type: 'danger', titre: 'Erreur', message: e instanceof ApiError ? e.message : 'Opération impossible.' });
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <>
      <Coquille
        titre="Justifications"
        description="Profils chauffeur modifiés : ce qui a changé et pourquoi"
      >
        <BarreOutils>
          <Segmente
            valeur={filtre}
            onChange={(v) => {
              setFiltre(v);
              setSelection(undefined);
              setDetail(undefined);
            }}
            options={[
              {
                valeur: 'a_traiter',
                libelle: 'À traiter',
                compte: compteurs ? compteurs.enAttente + compteurs.justifiees : undefined,
              },
              { valeur: 'traitee', libelle: 'Clos' },
            ]}
          />
          {compteurs && filtre === 'a_traiter' && (
            <p className="text-xs text-maboko-texte">
              {compteurs.justifiees} justifiée{compteurs.justifiees > 1 ? 's' : ''} à examiner ·{' '}
              {compteurs.enAttente} en attente de réponse
            </p>
          )}
        </BarreOutils>

        {erreur ? (
          <EtatErreur message={erreur} onReessayer={charger} />
        ) : !liste ? (
          <Chargement />
        ) : liste.length === 0 ? (
          <EtatVide
            titre={filtre === 'a_traiter' ? 'Aucune modification à traiter' : 'Aucun dossier clos'}
            message="Dès qu'un chauffeur modifie son profil, son dossier apparaît ici."
          />
        ) : (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
            {/* Liste des dossiers */}
            <div className="space-y-3">
              {liste.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => ouvrir(m.id)}
                  className={`carte w-full text-left transition-shadow hover:shadow-md ${
                    selection === m.id ? 'ring-2 ring-maboko-secondaire' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="cellule-titre truncate">{m.chauffeur.nomComplet}</p>
                      <p className="cellule-meta">
                        {m.chauffeur.matricule ?? '—'} · {date(m.creeLe, true)}
                      </p>
                    </div>
                    <span className={CLASSES_STATUT[m.statut]}>{LIBELLES_STATUT[m.statut]}</span>
                  </div>
                  <p className="mt-2 text-sm text-maboko-texte">
                    Modifié : <span className="font-medium">{m.changements.map((c) => c.libelle).join(', ')}</span>
                  </p>
                  {m.justification && (
                    <p className="mt-2 line-clamp-2 border-l-2 border-maboko-bordure pl-3 text-sm italic text-maboko-texte">
                      « {m.justification} »
                    </p>
                  )}
                </button>
              ))}
            </div>

            {/* Détail du dossier */}
            <div className="lg:sticky lg:top-4 lg:self-start">
              {selection === undefined ? (
                <div className="carte py-16 text-center text-sm text-maboko-texte">
                  Sélectionnez un dossier pour voir les modifications et la conversation.
                </div>
              ) : chargementDetail && !detail ? (
                <Chargement message="Ouverture du dossier…" />
              ) : detail ? (
                <article className="carte space-y-5">
                  <header className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold text-maboko-principale">{detail.chauffeur.nomComplet}</h2>
                      <p className="text-xs text-maboko-texte">
                        {detail.chauffeur.matricule ?? '—'}
                        {detail.chauffeur.telephone && <> · {detail.chauffeur.telephone}</>}
                        {detail.chauffeur.email && <> · {detail.chauffeur.email}</>}
                      </p>
                    </div>
                    <span className={CLASSES_STATUT[detail.statut]}>{LIBELLES_STATUT[detail.statut]}</span>
                  </header>

                  {/* Avant / après */}
                  <section>
                    <h3 className="mb-2 text-sm font-semibold text-maboko-principale">Ce qui a changé</h3>
                    <div className="overflow-x-auto rounded-xl border border-maboko-bordure">
                      <table className="w-full text-sm">
                        <thead className="bg-maboko-fond text-left text-xs text-maboko-texte">
                          <tr>
                            <th className="px-3 py-2 font-medium">Champ</th>
                            <th className="px-3 py-2 font-medium">Avant</th>
                            <th className="px-3 py-2 font-medium">Après</th>
                          </tr>
                        </thead>
                        <tbody>
                          {detail.changements.map((c) => (
                            <tr key={c.champ} className="border-t border-maboko-bordure align-top">
                              <td className="px-3 py-2 font-medium">{c.libelle}</td>
                              {CHAMPS_IMAGE.has(c.champ) ? (
                                <>
                                  <td className="px-3 py-2">
                                    {c.avant && c.champ === 'avatar_url' ? (
                                      // eslint-disable-next-line @next/next/no-img-element
                                      <img src={c.avant} alt="Ancienne photo" className="h-12 w-12 rounded-full object-cover" />
                                    ) : (
                                      <span className="text-maboko-texte">—</span>
                                    )}
                                  </td>
                                  <td className="px-3 py-2">
                                    {c.apres && c.champ === 'avatar_url' ? (
                                      // eslint-disable-next-line @next/next/no-img-element
                                      <img src={c.apres} alt="Nouvelle photo" className="h-12 w-12 rounded-full object-cover" />
                                    ) : (
                                      <span className="text-maboko-texte">{c.apres ? 'Nouvelle image envoyée' : 'Retirée'}</span>
                                    )}
                                  </td>
                                </>
                              ) : (
                                <>
                                  <td className="px-3 py-2 text-maboko-texte line-through decoration-rose-400/70">{c.avant ?? '—'}</td>
                                  <td className="px-3 py-2 font-semibold">{c.apres ?? '—'}</td>
                                </>
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>

                  {/* Conversation */}
                  <section>
                    <h3 className="mb-2 text-sm font-semibold text-maboko-principale">Conversation avec le chauffeur</h3>
                    <div className="max-h-80 space-y-2 overflow-y-auto rounded-xl bg-maboko-fond p-3">
                      {detail.messages.length === 0 ? (
                        <p className="py-6 text-center text-xs text-maboko-texte">Aucun message.</p>
                      ) : (
                        detail.messages.map((msg) => (
                          <div key={msg.id} className={`flex ${msg.deLEquipe ? 'justify-end' : 'justify-start'}`}>
                            <div
                              className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${
                                msg.deLEquipe
                                  ? 'rounded-br-sm bg-maboko-secondaire text-white'
                                  : 'rounded-bl-sm border border-maboko-bordure bg-white text-maboko-principale dark:bg-transparent'
                              }`}
                            >
                              <p className="whitespace-pre-line">
                                {msg.contenu ?? (msg.type === 'audio' ? '🎤 Message vocal' : msg.type === 'image' ? '📷 Photo' : '📎 Fichier')}
                              </p>
                              <p className={`mt-1 text-[10px] ${msg.deLEquipe ? 'text-white/70' : 'text-maboko-texte'}`}>
                                {msg.deLEquipe ? 'Équipe Maboko' : msg.auteur} · {date(msg.envoyeLe, true)}
                              </p>
                            </div>
                          </div>
                        ))
                      )}
                      <div ref={finFil} />
                    </div>

                    <div className="mt-3 flex gap-2">
                      <textarea
                        value={reponse}
                        onChange={(e) => setReponse(e.target.value.slice(0, 2000))}
                        placeholder="Répondre au chauffeur…"
                        className="champ min-h-[44px] flex-1"
                        rows={2}
                      />
                      <button
                        type="button"
                        onClick={envoyerReponse}
                        disabled={envoi || !reponse.trim()}
                        className="bouton-principal self-end"
                      >
                        Envoyer
                      </button>
                    </div>
                  </section>

                  {/* Clôture */}
                  {detail.statut !== 'traitee' ? (
                    <section className="border-t border-maboko-bordure pt-4">
                      {detail.statut === 'en_attente' && (
                        <p className="mb-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
                          Le chauffeur n&apos;a pas encore répondu. Vous pouvez le relancer ci-dessus ou clore le
                          dossier si la modification est évidente.
                        </p>
                      )}
                      <textarea
                        value={note}
                        onChange={(e) => setNote(e.target.value.slice(0, 1000))}
                        placeholder="Note interne (facultative) : ex. conforme à la carte grise."
                        className="champ mb-2 w-full"
                        rows={2}
                      />
                      <button type="button" onClick={cloturer} disabled={envoi} className="bouton-secondaire w-full">
                        Clore le dossier
                      </button>
                    </section>
                  ) : (
                    <p className="rounded-xl bg-green-50 px-3 py-2 text-xs text-green-800">
                      Clos le {date(detail.traiteeLe, true)}
                      {detail.traiteePar && <> par {detail.traiteePar}</>}
                      {detail.noteAdmin && <> · « {detail.noteAdmin} »</>}
                    </p>
                  )}
                </article>
              ) : null}
            </div>
          </div>
        )}
      </Coquille>

      <Alerte
        ouvert={alerte.ouvert}
        type={alerte.type}
        titre={alerte.titre}
        message={alerte.message}
        onFermer={() => setAlerte({ ...alerte, ouvert: false })}
      />
    </>
  );
}
