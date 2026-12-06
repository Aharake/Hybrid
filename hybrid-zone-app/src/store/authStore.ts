import { create } from 'zustand';
import { Platform } from 'react-native';
import type * as GoogleSigninModule from '@react-native-google-signin/google-signin';
import type * as AppleAuthenticationModule from 'expo-apple-authentication';
import { apiFetch, clearStoredToken, getStoredToken, setStoredToken } from '@/api/client';
import { deleteAccount as deleteAccountRequest } from '@/api/me';
import { useRootStore } from './rootStore';
import { useTrackerStore, resetTrackerStore } from './trackerStore';
import { useSubscriptionStore } from './subscriptionStore';
import { readOfflineCache, setOfflineUser } from '@/engine/offlineSync';
import { resetFoodStore } from './foodStore';
import { resetHomeStore } from './homeStore';
import { resetProgramStore } from '@/hooks/useProgramInfo';
import { resetRunProgramStore } from '@/store/runProgramStore';

// Set once Google Cloud Console credentials exist (see README) — the Google
// button in AuthScreen hides itself until this is present, so this file is
// safe to ship before that setup is done.
const GOOGLE_WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
const GOOGLE_IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;

export const isGoogleSignInConfigured = Boolean(GOOGLE_WEB_CLIENT_ID);

// The Google Sign-In package touches a native module (RNGoogleSignin) as
// soon as it's imported — fine in a custom EAS dev build, but it crashes
// the whole app on startup under Expo Go, which only ships a fixed set of
// modules. Loading it lazily, only when Google sign-in actually runs, means
// the rest of the app keeps working in Expo Go while that isn't set up.
function loadGoogleSignin(): typeof GoogleSigninModule {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('@react-native-google-signin/google-signin');
}

// Same lazy-require reasoning as Google above, for the native AppleAuthentication module.
function loadAppleAuthentication(): typeof AppleAuthenticationModule {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('expo-apple-authentication');
}

export const isAppleSignInAvailable = Platform.OS === 'ios';

export interface AuthUser {
  id: string;
  email: string;
  name?: string | null;
  // Profile photo, stored as a small (~256px) JPEG data URI in Better Auth's
  // built-in `image` field — see updateProfile below.
  image?: string | null;
}

interface AuthStore {
  user: AuthUser | null;
  loading: boolean;
  error: string | null;
  bootstrap: () => Promise<void>;
  signUp: (email: string, password: string, name: string) => Promise<boolean>;
  signIn: (email: string, password: string) => Promise<boolean>;
  signInWithGoogle: () => Promise<boolean>;
  signInWithApple: () => Promise<boolean>;
  // Updates the signed-in user's name and/or photo (Better Auth update-user).
  updateProfile: (fields: { name?: string; image?: string | null }) => Promise<boolean>;
  signOut: () => Promise<void>;
  // Permanently deletes the account server-side, then clears local state the
  // same way signOut does. Does not cancel an active RevenueCat/store
  // subscription — that's billed independently by Apple/Google.
  deleteAccount: () => Promise<{ ok: boolean; error?: string }>;
  clearError: () => void;
}

async function extractErrorMessage(response: Response): Promise<string> {
  try {
    const body = await response.json();
    return body?.message ?? body?.error?.message ?? 'Something went wrong. Please try again.';
  } catch {
    return 'Something went wrong. Please try again.';
  }
}

// Shared by every sign-in path (email, Google, later Apple): a successful
// Better Auth response carries the bearer token in the `set-auth-token`
// header and the user in the JSON body. Persists the token and updates
// store state; returns false (with `error` set) on any failure.
async function finishAuth(
  response: Response,
  set: (partial: Partial<AuthStore>) => void,
): Promise<boolean> {
  if (!response.ok) {
    set({ loading: false, error: await extractErrorMessage(response) });
    return false;
  }
  const token = response.headers.get('set-auth-token');
  const data = await response.json();
  if (!token || !data?.user) {
    set({ loading: false, error: 'Signed in, but no session was returned.' });
    return false;
  }
  await setStoredToken(token);
  set({ loading: false, user: data.user, error: null });
  setOfflineUser(data.user);
  useTrackerStore.getState().hydrateFromBackend().catch(() => {});
  useSubscriptionStore.getState().loginUser(data.user.id).catch(() => {});
  return true;
}

export const useAuthStore = create<AuthStore>((set, get) => ({
  user: null,
  loading: false,
  error: null,

  // Runs once on app launch: if a token is already stored, verify it's still
  // valid against the API before dropping the user straight into the Tracker.
  bootstrap: async () => {
    const token = await getStoredToken();
    if (!token) {
      useRootStore.getState().setPhase('onboarding');
      return;
    }
    // Open straight away from the copy kept on the phone (works with no
    // connection); the account check below then refreshes everything.
    const cached = readOfflineCache();
    if (cached) {
      set({ user: cached.user });
      useTrackerStore.getState().applyOfflineData(cached.tracker);
      setOfflineUser(cached.user);
      useRootStore.getState().setPhase('authenticated');
    }
    let status: number | null = null; // null = couldn't reach the server
    try {
      const response = await apiFetch('/api/auth/get-session', { method: 'GET' });
      status = response.status;
      if (response.ok) {
        const data = await response.json();
        if (data?.user) {
          if (cached && cached.user.id !== data.user.id) {
            // a different account's copy — don't mix them
            resetTrackerStore();
            resetFoodStore();
    resetHomeStore();
    resetProgramStore();
    resetRunProgramStore();
          }
          set({ user: data.user });
          setOfflineUser(data.user);
          useRootStore.getState().setPhase('authenticated');
          useTrackerStore.getState().hydrateFromBackend().catch(() => {});
          useSubscriptionStore.getState().loginUser(data.user.id).catch(() => {});
          return;
        }
        status = 401; // 200 but no user: the server no longer recognises this token
      }
    } catch {
      status = null;
    }
    if (status === 401 || status === 403) {
      await clearStoredToken();
      set({ user: null });
      setOfflineUser(null);
      resetTrackerStore();
    resetFoodStore();
    resetHomeStore();
    resetProgramStore();
    resetRunProgramStore();
      useRootStore.getState().setPhase('onboarding');
      return;
    }
    // Offline, or the server had a hiccup: the token is very likely still
    // valid, so don't sign the user out (and drop them into the quiz) — let them
    // in and load their data as soon as we can reach the server again.
    useRootStore.getState().setPhase('authenticated');
    useTrackerStore.getState().hydrateFromBackend().catch(() => {});
  },

  signUp: async (email, password, name) => {
    set({ loading: true, error: null });
    try {
      const response = await apiFetch('/api/auth/sign-up/email', {
        method: 'POST',
        body: JSON.stringify({ email, password, name }),
      });
      return await finishAuth(response, set);
    } catch {
      set({ loading: false, error: 'Could not reach the server. Check your connection.' });
      return false;
    }
  },

  signIn: async (email, password) => {
    set({ loading: true, error: null });
    try {
      const response = await apiFetch('/api/auth/sign-in/email', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      return await finishAuth(response, set);
    } catch {
      set({ loading: false, error: 'Could not reach the server. Check your connection.' });
      return false;
    }
  },

  // Native "ID token" flow: sign in on-device with the Google SDK, then hand
  // that idToken to Better Auth to exchange for a session — no OAuth
  // redirect/webview involved. See auth.ts on the server for why clientId
  // is an array there (this idToken's audience is whichever client made the
  // request, so the server has to accept all of them).
  signInWithGoogle: async () => {
    if (!GOOGLE_WEB_CLIENT_ID) {
      set({ error: 'Google sign-in is not configured yet.' });
      return false;
    }
    set({ loading: true, error: null });
    try {
      const { GoogleSignin, isSuccessResponse } = loadGoogleSignin();
      GoogleSignin.configure({
        webClientId: GOOGLE_WEB_CLIENT_ID,
        ...(GOOGLE_IOS_CLIENT_ID ? { iosClientId: GOOGLE_IOS_CLIENT_ID } : {}),
      });
      if (Platform.OS === 'android') {
        await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      }
      const result = await GoogleSignin.signIn();
      if (!isSuccessResponse(result)) {
        set({ loading: false });
        return false; // user cancelled — not an error
      }
      const idToken = result.data.idToken;
      if (!idToken) {
        set({ loading: false, error: 'Google did not return an ID token.' });
        return false;
      }
      const response = await apiFetch('/api/auth/sign-in/social', {
        method: 'POST',
        body: JSON.stringify({ provider: 'google', idToken: { token: idToken } }),
      });
      return await finishAuth(response, set);
    } catch {
      set({ loading: false, error: 'Google sign-in failed. Please try again.' });
      return false;
    }
  },

  // Native flow, same shape as signInWithGoogle: sign in on-device with
  // Apple's SDK, then hand the identityToken to Better Auth. Apple only
  // returns the user's name/email on the very first authorization for this
  // app, so those are passed alongside the token when present.
  signInWithApple: async () => {
    if (!isAppleSignInAvailable) {
      set({ error: 'Sign in with Apple is not available on this device.' });
      return false;
    }
    set({ loading: true, error: null });
    try {
      const AppleAuthentication = loadAppleAuthentication();
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });
      if (!credential.identityToken) {
        set({ loading: false, error: 'Apple did not return an identity token.' });
        return false;
      }
      const hasNameOrEmail = credential.fullName?.givenName || credential.fullName?.familyName || credential.email;
      const response = await apiFetch('/api/auth/sign-in/social', {
        method: 'POST',
        body: JSON.stringify({
          provider: 'apple',
          idToken: {
            token: credential.identityToken,
            ...(hasNameOrEmail
              ? {
                  user: {
                    ...(credential.fullName?.givenName || credential.fullName?.familyName
                      ? { name: { firstName: credential.fullName?.givenName ?? '', lastName: credential.fullName?.familyName ?? '' } }
                      : {}),
                    ...(credential.email ? { email: credential.email } : {}),
                  },
                }
              : {}),
          },
        }),
      });
      const ok = await finishAuth(response, set);
      // Apple only sends the name on the very first authorization; if this
      // account somehow has none yet (e.g. created before we forwarded it),
      // fill it in now while we have it.
      const appleName = [credential.fullName?.givenName, credential.fullName?.familyName].filter(Boolean).join(' ');
      if (ok && appleName && !useAuthStore.getState().user?.name) {
        await useAuthStore.getState().updateProfile({ name: appleName });
      }
      return ok;
    } catch (err) {
      if (err && typeof err === 'object' && 'code' in err && err.code === 'ERR_REQUEST_CANCELED') {
        set({ loading: false });
        return false; // user cancelled — not an error
      }
      set({ loading: false, error: 'Apple sign-in failed. Please try again.' });
      return false;
    }
  },

  updateProfile: async (fields) => {
    try {
      const response = await apiFetch('/api/auth/update-user', { method: 'POST', body: JSON.stringify(fields) });
      if (!response.ok) return false;
      set((s) => (s.user ? { user: { ...s.user, ...fields } } : {}));
      const u = get().user;
      if (u) setOfflineUser(u);
      return true;
    } catch {
      return false;
    }
  },

  signOut: async () => {
    try {
      await apiFetch('/api/auth/sign-out', { method: 'POST' });
    } catch {
      // best-effort — clear local state regardless
    }
    try {
      await loadGoogleSignin().GoogleSignin.signOut();
    } catch {
      // no-op if there was never a Google session, or the native module
      // isn't available (e.g. running in Expo Go)
    }
    await clearStoredToken();
    set({ user: null });
    setOfflineUser(null); // deletes this account's copy on the phone
    resetTrackerStore();
    resetFoodStore();
    resetHomeStore();
    resetProgramStore();
    resetRunProgramStore();
    useSubscriptionStore.getState().logoutUser().catch(() => {});
    useRootStore.getState().setPhase('loggedOut');
  },

  deleteAccount: async () => {
    try {
      await deleteAccountRequest();
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Could not delete your account. Please try again.' };
    }
    try {
      await loadGoogleSignin().GoogleSignin.signOut();
    } catch {
      // no-op if there was never a Google session
    }
    await clearStoredToken();
    set({ user: null });
    setOfflineUser(null); // deletes this account's copy on the phone
    resetTrackerStore();
    resetFoodStore();
    resetHomeStore();
    resetProgramStore();
    resetRunProgramStore();
    useSubscriptionStore.getState().logoutUser().catch(() => {});
    useRootStore.getState().setPhase('loggedOut');
    return { ok: true };
  },

  clearError: () => set({ error: null }),
}));
