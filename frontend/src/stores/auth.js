import { defineStore } from 'pinia';
import {
    onAuthStateChanged,
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    signOut as firebaseSignOut,
    GoogleAuthProvider,
    signInWithPopup,
    sendPasswordResetEmail,
    updateProfile,
    updatePassword,
    reauthenticateWithCredential,
    EmailAuthProvider,
    confirmPasswordReset,
    verifyPasswordResetCode
} from 'firebase/auth';
import { getFirebaseAuth } from '../services/firebase';
import { api } from '../services/api';
import { mapAuthError } from '../utils/authErrors';

// Module-level single-flight guard so App.vue and the router guard cannot
// initialise Firebase/auth concurrently.
let initPromise = null;

/**
 * Store a friendly error message and rethrow it so callers can display it.
 */
const failWith = (store, err) => {
    const message = mapAuthError(err);
    store.error = message;
    throw new Error(message);
};

export const useAuthStore = defineStore('auth', {
    state: () => ({
        user: null,
        loading: true,
        authReady: false,
        error: null,
        _auth: null
    }),

    actions: {
        async init() {
            if (this.authReady && this._auth) {
                return this.user;
            }
            if (initPromise) {
                return initPromise;
            }
            initPromise = this._init().finally(() => {
                initPromise = null;
            });
            return initPromise;
        },

        async _init() {
            try {
                // We use a temporary api instance without token to get config
                const tempApi = api(() => null);
                const config = await tempApi.getFirebaseConfig();

                this._auth = await getFirebaseAuth(config);

                return new Promise((resolve) => {
                    onAuthStateChanged(this._auth, (user) => {
                        this.user = user;
                        this.loading = false;
                        this.authReady = true;
                        resolve(user);
                    });
                });
            } catch (err) {
                console.error('Auth initialization failed:', err);
                this.error = err.message;
                this.loading = false;
                this.authReady = true;
                throw err;
            }
        },

        async login(email, password) {
            this.loading = true;
            try {
                await signInWithEmailAndPassword(this._auth, email, password);
            } catch (err) {
                failWith(this, err);
            } finally {
                this.loading = false;
            }
        },

        async loginWithGoogle() {
            this.loading = true;
            try {
                const provider = new GoogleAuthProvider();
                await signInWithPopup(this._auth, provider);
            } catch (err) {
                failWith(this, err);
            } finally {
                this.loading = false;
            }
        },

        async register(email, password) {
            this.loading = true;
            try {
                const userCredential = await createUserWithEmailAndPassword(this._auth, email, password);
                this.user = userCredential.user; // Update state immediately

                // Send the welcome email in the background so SMTP latency never
                // delays navigation into the app/onboarding flow.
                const sendWelcome = async () => {
                    try {
                        const authenticatedApi = api((forceRefresh) => this.getToken(forceRefresh));
                        await authenticatedApi.sendWelcomeEmail();
                    } catch (emailError) {
                        console.error('Failed to send welcome email:', emailError);
                    }
                };
                void sendWelcome();
            } catch (err) {
                failWith(this, err);
            } finally {
                this.loading = false;
            }
        },

        async logout() {
            try {
                await firebaseSignOut(this._auth);
                this.user = null;
            } catch (err) {
                failWith(this, err);
            }
        },

        async getToken(forceRefresh = false) {
            if (this.user) {
                return await this.user.getIdToken(forceRefresh);
            }
            return null;
        },

        async resetPassword(email) {
            try {
                await sendPasswordResetEmail(this._auth, email);
            } catch (err) {
                failWith(this, err);
            }
        },

        async verifyResetCode(oobCode) {
            try {
                return await verifyPasswordResetCode(this._auth, oobCode);
            } catch (err) {
                failWith(this, err);
            }
        },

        async confirmReset(oobCode, newPassword) {
            try {
                await confirmPasswordReset(this._auth, oobCode, newPassword);
            } catch (err) {
                failWith(this, err);
            }
        },

        async updateProfile(updates) {
            if (!this.user) throw new Error('No user logged in');
            try {
                await updateProfile(this.user, updates);
                // Refresh user state
                this.user = { ...this._auth.currentUser };
            } catch (err) {
                failWith(this, err);
            }
        },

        async changePassword(currentPassword, newPassword) {
            if (!this.user) throw new Error('No user logged in');
            try {
                const credential = EmailAuthProvider.credential(this.user.email, currentPassword);
                await reauthenticateWithCredential(this.user, credential);
                await updatePassword(this.user, newPassword);
            } catch (err) {
                failWith(this, err);
            }
        }
    }
});
