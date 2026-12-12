import { useCallback, useEffect, useRef, useState } from 'react'
import { RELAIS, ouvrirSalon } from '../../lib/motssecrets/reseau'

const INITIAL = { relaisPrêts: 0, relaisTotal: RELAIS.length, partenaire: false }

// Garde la liaison en ligne ouverte tant que `actif` est vrai (la ferme proprement sinon, ou quand le code / le rôle change).
//   rouvrir : un nombre qu'on augmente pour forcer une nouvelle connexion ; journal : journal local au moment de l'ouverture (null pour un invité qui attend) ; relais : adresses personnalisées (sinon les relais publics)
//   onJournal(j) : un journal plus long vient du partenaire ; onSuite(code) : il lance une nouvelle partie ; onPartenaire() : on vient de le voir en ligne
// Renvoie l'état de la liaison, publier(journal) (à appeler après chaque coup joué ici) et annoncerSuite(code).
export function useSalon({ actif, code, moi, rouvrir = 0, journal, relais, onJournal, onSuite, onPartenaire }) {
  const [liaison, setLiaison] = useState({ ...INITIAL, pour: null })
  const salon = useRef(null), rappels = useRef({}), dernier = useRef(journal)
  useEffect(() => { rappels.current = { onJournal, onSuite, onPartenaire }; dernier.current = journal })     // les rappels sont toujours ceux du dernier affichage
  const pour = `${code}|${moi}`
  useEffect(() => {
    if (!actif || !code) return undefined
    const s = ouvrirSalon({
      code, moi, journal: dernier.current, relais: relais && relais.length ? relais : RELAIS,
      onJournal: j => rappels.current.onJournal?.(j), onSuite: c => rappels.current.onSuite?.(c),
      onÉtat: e => { setLiaison({ ...e, pour }); if (e.partenaire) rappels.current.onPartenaire?.() },
    })
    salon.current = s
    return () => { s.fermer(); if (salon.current === s) salon.current = null }
  }, [actif, code, moi, relais, pour, rouvrir])
  const publier = useCallback(j => salon.current?.mettreÀJour(j), [])
  const annoncerSuite = useCallback(c => salon.current?.annoncerSuite(c), [])
  const courante = actif && liaison.pour === pour ? liaison : { ...INITIAL, relaisTotal: (relais && relais.length) || RELAIS.length }
  return { liaison: courante, publier, annoncerSuite }
}
