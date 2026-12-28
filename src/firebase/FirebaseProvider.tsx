import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  auth,
  onAuthStateChanged,
  signInWithGoogle,
  signOutFirebase,
  testConnection,
  type User,
} from './index';

interface FirebaseContextValue {
  user: User | null;
  authReady: boolean;
  connected: boolean;
  isAdmin: boolean;
  signInGoogle: () => Promise<User>;
  signOutGoogle: () => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextValue>({
  user: null,
  authReady: false,
  connected: false,
  isAdmin: false,
  signInGoogle: signInWithGoogle,
  signOutGoogle: signOutFirebase,
});

export const FirebaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    void testConnection().then((ok) => setConnected(ok));
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const isAdmin = Boolean(
    user && user.emailVerified && user.email?.toLowerCase() === 'lucijk60@gmail.com'
  );

  return (
    <FirebaseContext.Provider
      value={{
        user,
        authReady,
        connected,
        isAdmin,
        signInGoogle: signInWithGoogle,
        signOutGoogle: signOutFirebase,
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
};

export function useFirebase(): FirebaseContextValue {
  return useContext(FirebaseContext);
}
