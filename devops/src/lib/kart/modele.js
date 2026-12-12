// Modèle 3D personnel du pilote (fichier .glb choisi par le joueur) : lecture, mise à l'échelle, orientation, animation, portrait.
// Le modèle remplace le pilote dessiné par le jeu ; le kart reste celui du jeu.
import { THREE } from '../course/geo3d.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone as cloneSquelette } from 'three/examples/jsm/utils/SkeletonUtils.js'

// lit un fichier .glb (ArrayBuffer) ; renvoie la scène, les animations et le nombre de triangles
export function analyserGlb(données) {
  return new Promise((ok, ko) => {
    try {
      new GLTFLoader().parse(données.slice(0), '', g => {
        let triangles = 0; g.scene.traverse(o => { if (o.isMesh && o.geometry) { const n = o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position?.count || 0; triangles += n / 3 } })
        ok({ scène: g.scene, animations: g.animations || [], triangles: Math.round(triangles) })
      }, e => ko(new Error(messageErreur(e))))
    } catch (e) { ko(new Error(messageErreur(e))) }
  })
}
function messageErreur(e) {
  const m = String(e?.message || e || '')
  if (/draco/i.test(m)) return 'ce modèle est compressé (Draco) : exporte-le sans compression'
  if (/meshopt|KTX2|basis/i.test(m)) return 'ce modèle utilise une compression non prise en charge'
  if (/magic|JSON|Unexpected/i.test(m)) return 'ce fichier n\'est pas un modèle .glb valide'
  return 'modèle illisible'
}

// animation jouée par défaut : une pose assise ou de conduite si le fichier en a une, sinon une attente,
// sinon la première qui n'est ni une marche ni une course (un pilote ne marche pas dans son kart)
export function animationParDéfaut(animations) {
  const noms = animations.map(a => a.name || '')
  for (const motif of [/(^|[^a-z])(sit|seat|assis|driv|conduit|kart)/i, /(^|[^a-z])(idle|repos|stand|attente|breath|respir)/i]) { const n = noms.find(x => motif.test(x)); if (n) return n }
  return noms.find(n => !/walk|run|marche|course|jump|saut|sprint/i.test(n)) ?? noms[0] ?? ''
}
// voulu : nom d'animation, '' pour aucune, null pour celle par défaut
function clipDe(animations, voulu) {
  if (voulu === '') return null
  return animations.find(a => a.name === voulu) || animations.find(a => a.name === animationParDéfaut(animations)) || null
}

// Fige le déplacement horizontal de l'os racine (marche, course : le personnage avancerait hors du kart) ; garde le mouvement vertical.
// La verticale est exprimée dans le repère du parent de l'os (les armatures sont souvent tournées ou mises à l'échelle).
function surPlace(clip, objet) {
  const racines = new Map(); objet.traverse(o => { if (o.isBone && !o.parent?.isBone) racines.set(o.name, o) })
  const c = clip.clone(), haut = new THREE.Vector3(), q = new THREE.Quaternion(), d = new THREE.Vector3(), p0 = new THREE.Vector3(), éch = new THREE.Vector3()
  for (const piste of c.tracks) {
    const i = piste.name.lastIndexOf('.'), os = racines.get(piste.name.slice(0, i))
    if (!os || piste.name.slice(i + 1) !== 'position') continue
    const v = piste.values, n = piste.times.length, pas = v.length / n        // 3 valeurs par clé, ou 9 en spline cubique (tangente, valeur, tangente)
    if (pas !== 3 && pas !== 9) continue
    if (os.parent) { os.parent.matrixWorld.decompose(d, q, éch); q.invert() } else q.identity()
    haut.set(0, 1, 0).applyQuaternion(q).normalize()
    const val = pas === 9 ? 3 : 0; p0.fromArray(v, val)
    for (let k = 0; k < n; k++) for (let e = 0; e < pas; e += 3) {
      const j = k * pas + e, valeur = e === val
      d.fromArray(v, j); if (valeur) d.sub(p0)
      const s = d.dot(haut); d.copy(haut).multiplyScalar(s); if (valeur) d.add(p0)
      d.toArray(v, j)
    }
  }
  return c
}

// pilote à partir du modèle : même interface que les pilotes du jeu ({ groupe, animer })
// quarts : quarts de tour pour l'orienter (les modèles glTF regardent en général vers +z) ; taille : facteur de hauteur ;
// hauteur : décalage vertical (m) ; animation : nom de l'animation, '' pour aucune, null pour celle par défaut
export function créerPilotePerso(modèle, { quarts = 0, taille = 1, hauteur = 0, animation = null } = {}) {
  const objet = cloneSquelette(modèle.scène), norm = new THREE.Group(), groupe = new THREE.Group(), anim = new THREE.Group()     // groupe : placé par le kart ; anim : animé
  objet.updateMatrixWorld(true); objet.traverse(o => { if (o.isSkinnedMesh) o.computeBoundingBox() })     // maillages à os : boîte calculée avec les os à jour
  const boîte = new THREE.Box3().setFromObject(objet), dim = boîte.getSize(new THREE.Vector3()), centre = boîte.getCenter(new THREE.Vector3())
  const éch = (1.85 * taille) / Math.max(0.001, dim.y)
  const clip = clipDe(modèle.animations, animation), mixer = clip ? new THREE.AnimationMixer(objet) : null
  if (clip) mixer.clipAction(surPlace(clip, objet)).play()
  objet.position.set(-centre.x, -boîte.min.y, -centre.z)
  norm.add(objet); norm.scale.setScalar(éch); norm.rotation.y = Math.PI / 2 + quarts * Math.PI / 2; norm.position.y = -0.5 + hauteur
  anim.add(norm); groupe.add(anim)
  objet.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false } })
  let dernier = 0
  return {
    groupe, perso: true,
    animer({ t, volant = 0, dérive = 0, expression = 'normal' }) {
      const dt = Math.min(0.1, Math.max(0, t - dernier)); dernier = t; mixer?.update(dt)
      const joie = expression === 'joie'
      anim.rotation.x = -(volant * 0.1 + dérive * 0.2) + (expression === 'peur' ? Math.sin(t * 28) * 0.12 : 0)
      anim.rotation.y = joie ? Math.sin(t * 3) * 0.35 : volant * 0.15
      anim.position.y = joie ? Math.abs(Math.sin(t * 7)) * 0.15 : 0
    },
  }
}

// Portrait (haut du modèle vu de trois quarts, dans la pose de son animation) pour le classement en course ; null si WebGL manque
export function portraitPerso(modèle, réglages = {}) {
  let renderer = null, url = null
  try {
    const pil = créerPilotePerso(modèle, réglages), scène = new THREE.Scene()
    scène.add(pil.groupe); pil.animer({ t: 0 }); pil.groupe.updateMatrixWorld(true)
    const boîte = new THREE.Box3().setFromObject(pil.groupe, true), dim = boîte.getSize(new THREE.Vector3()), c = boîte.getCenter(new THREE.Vector3())
    const h = Math.max(0.2, dim.y * 0.3), y = boîte.max.y - h * 0.5            // à peu près la tête et les épaules : le haut du modèle
    const toile = document.createElement('canvas'); toile.width = toile.height = 128
    renderer = new THREE.WebGLRenderer({ canvas: toile, alpha: true, antialias: true, preserveDrawingBuffer: true })
    renderer.setSize(128, 128, false); renderer.outputColorSpace = THREE.SRGBColorSpace
    scène.add(new THREE.HemisphereLight(0xffffff, 0x404060, 1.6)); const l = new THREE.DirectionalLight(0xffffff, 2.2); l.position.set(3, 3, 2); scène.add(l)
    const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 50), dist = (h * 0.62) / Math.tan(THREE.MathUtils.degToRad(15))
    cam.position.set(c.x + dist * 0.94, y + h * 0.08, c.z + dist * 0.34); cam.lookAt(c.x, y, c.z)
    renderer.render(scène, cam); url = toile.toDataURL('image/png')
  } catch { /* WebGL indisponible : le classement garde le portrait du pilote du jeu */ }
  if (renderer) { renderer.dispose(); renderer.forceContextLoss?.() }
  return url
}
