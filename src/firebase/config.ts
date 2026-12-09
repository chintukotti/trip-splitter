import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY ?? 'AIzaSyD9LDnmT05NLrYrDqIEruNODGHWUMNn6Ec',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? 'trip-splitter-1f6c5.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID ?? 'trip-splitter-1f6c5',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ?? 'trip-splitter-1f6c5.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '458405976711',
  appId: import.meta.env.VITE_FIREBASE_APP_ID ?? '1:458405976711:web:5f399aa4cf339be8d83622',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID ?? 'G-4WE9R04KXY',
};

// Single shared app instance
export const firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);
export const db = getFirestore(firebaseApp);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
