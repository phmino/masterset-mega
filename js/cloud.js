// Login com Google e armazenamento na nuvem (Firebase Auth + Firestore).
// Carregado sob demanda pelo app.js só quando js/firebase-config.js está preenchido.
const V = '10.14.1';
const [{ initializeApp }, authMod, fsMod] = await Promise.all([
  import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`),
  import(`https://www.gstatic.com/firebasejs/${V}/firebase-auth.js`),
  import(`https://www.gstatic.com/firebasejs/${V}/firebase-firestore.js`),
]);
const { getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, onAuthStateChanged, signOut: fbSignOut } = authMod;
const { getFirestore, doc, onSnapshot, runTransaction } = fsMod;

let auth, db;

export async function init(config, onUser) {
  const app = initializeApp(config);
  auth = getAuth(app);
  auth.languageCode = 'pt-BR';
  db = getFirestore(app);
  getRedirectResult(auth).catch(() => {});
  onAuthStateChanged(auth, onUser);
}

export async function signIn() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    await signInWithPopup(auth, provider);
  } catch (e) {
    // Popup bloqueado (alguns apps instalados no celular): entra por redirecionamento.
    if (/popup-blocked|operation-not-supported/.test(e.code || '')) return signInWithRedirect(auth, provider);
    throw e;
  }
}

export const signOut = () => fbSignOut(auth);

// Escuta o documento do usuário; ignora o eco das próprias gravações.
export function watch(uid, onData, onError) {
  return onSnapshot(doc(db, 'users', uid), (snap) => {
    if (snap.metadata.hasPendingWrites) return;
    onData(snap.exists() ? snap.data() : null);
  }, onError);
}

// Lê, junta e grava numa transação. mergeFn(dadosAtuais) devolve o novo documento ou null (nada a gravar).
export function update(uid, mergeFn) {
  const ref = doc(db, 'users', uid);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const next = mergeFn(snap.exists() ? snap.data() : null);
    if (next) tx.set(ref, next);
  });
}
