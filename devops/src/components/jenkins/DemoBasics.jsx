// Démo « vidéo » d'une leçon de Jenkins Basics (scénarios en anglais, lecteur commun avec la formation Pipelines CI/CD).
import LecteurDemo from '../pipelines/LecteurDemo'
import { DEMOS_BASICS } from '../../lib/jenkins/demosBasics'

export default function DemoBasics({ id, auto = true, onFin }) {
  return <LecteurDemo scénario={DEMOS_BASICS[id]} langue="en" auto={auto} onFin={onFin} />
}
