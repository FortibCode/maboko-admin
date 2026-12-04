'use client';

import { useState } from 'react';

/* -----------------------------------------------------------------------
   Modale de refus avec commentaire obligatoire.
   L'administrateur explique pourquoi il refuse : le motif est enregistré
   sur la fiche et transmis à l'utilisateur par notification.
----------------------------------------------------------------------- */

interface PropsModalRefus {
  ouvert: boolean;
  /** Ex. « Refuser l'artisan Jean Mabiala » */
  titre: string;
  /** Motifs fréquents, proposés en un clic pour gagner du temps. */
  suggestions?: string[];
  onConfirmer: (motif: string) => void;
  onAnnuler: () => void;
}

const LONGUEUR_MAX = 500;

export function ModalRefus({ ouvert, ...props }: PropsModalRefus) {
  // Le contenu n'est monté qu'à l'ouverture : chaque refus repart d'un
  // champ vide.
  return ouvert ? <ContenuRefus {...props} /> : null;
}

function ContenuRefus({ titre, suggestions = [], onConfirmer, onAnnuler }: Omit<PropsModalRefus, 'ouvert'>) {
  const [motif, setMotif] = useState('');

  const valide = motif.trim().length >= 5;

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="titre-refus">
      <div className="modal-contenu">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-600">
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </div>

        <h3 id="titre-refus" className="mb-2 text-center text-lg font-bold text-maboko-principale">
          {titre}
        </h3>
        <p className="mb-4 text-center text-xs text-maboko-texte">
          Expliquez pourquoi vous refusez. Ce commentaire sera envoyé à l&apos;utilisateur pour qu&apos;il
          sache quoi corriger.
        </p>

        {suggestions.length > 0 && (
          <div className="mb-3 flex flex-wrap gap-1.5">
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setMotif((m) => (m.trim() ? `${m.trim()} ${s}` : s))}
                className="pastille-neutre cursor-pointer hover:opacity-80"
              >
                + {s}
              </button>
            ))}
          </div>
        )}

        <textarea
          value={motif}
          onChange={(e) => setMotif(e.target.value.slice(0, LONGUEUR_MAX))}
          placeholder="Ex. : la photo de la pièce d'identité est illisible, merci d'en envoyer une nouvelle."
          className="champ mb-1 w-full"
          rows={4}
          autoFocus
        />
        <p className="mb-4 text-right text-[11px] text-maboko-texte">
          {motif.length} / {LONGUEUR_MAX}
          {!valide && motif.length > 0 && ' · 5 caractères minimum'}
        </p>

        <div className="flex gap-2">
          <button type="button" onClick={onAnnuler} className="bouton-secondaire flex-1">
            Annuler
          </button>
          <button
            type="button"
            disabled={!valide}
            onClick={() => onConfirmer(motif.trim())}
            className="bouton-danger flex-1"
          >
            Confirmer le refus
          </button>
        </div>
      </div>
    </div>
  );
}
