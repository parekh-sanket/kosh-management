/** Which Firebase project keeps the copies. These are not secrets: the rules in firestore.rules decide who can read what. */
export const firebase = {
  apiKey: 'AIzaSyAwYvwlE_-WJwuonBVZpvohxXBcfzUQV3g', authDomain: 'kosh-management.firebaseapp.com', projectId: 'kosh-management',
  storageBucket: 'kosh-management.firebasestorage.app', messagingSenderId: '477872910601', appId: '1:477872910601:web:10576027921d9c9d20a3d8',
}
/** The app as Google knows it. Also not secret. */
export const googleClient = '477872910601-gn9rgniguqf1v6fu29vk6ajgt9h9av9d.apps.googleusercontent.com'

/** Where the app was in the steps of the back button when it went to Google's page. */
export const leftAt = 'google.left'
