/**
 * Maps raw Firebase auth error codes to short, user-friendly messages.
 * Unknown errors keep their original message so nothing is hidden.
 */
const MESSAGES = {
    'auth/invalid-credential': 'Incorrect email or password.',
    'auth/wrong-password': 'Incorrect email or password.',
    'auth/user-not-found': 'No account found with that email.',
    'auth/invalid-email': "That email address doesn't look right.",
    'auth/email-already-in-use': 'An account with this email already exists. Try logging in instead.',
    'auth/weak-password': 'Your password needs to be at least 6 characters.',
    'auth/too-many-requests': 'Too many attempts. Please wait a moment and try again.',
    'auth/popup-closed-by-user': 'The sign-in popup was closed before finishing.',
    'auth/popup-blocked': 'Your browser blocked the sign-in popup. Allow popups and try again.',
    'auth/network-request-failed': 'Network error. Check your connection and try again.',
    'auth/operation-not-allowed': "This sign-in method isn't enabled for this app.",
    'auth/missing-password': 'Please enter your password.',
    'auth/expired-action-code': 'This reset link has expired. Request a new one.',
    'auth/invalid-action-code': 'This reset link is invalid or has already been used.',
    'auth/requires-recent-login': 'Please sign in again to continue.',
};

export const mapAuthError = (error) => {
    if (!error) return 'Something went wrong. Please try again.';
    const code = typeof error.code === 'string' ? error.code : '';
    if (code && MESSAGES[code]) return MESSAGES[code];
    return error.message || 'Something went wrong. Please try again.';
};

export default mapAuthError;
