/**
 * Small logging facade for frontend application code.
 *
 * Keeping console access in this module keeps direct console calls out of
 * components (pi-lens excludes logger.js files from the no-console rule) while
 * preserving a single place to swap in remote logging later.
 */
const write = (method, args) => {
    if (typeof console === 'undefined' || typeof console[method] !== 'function') return;
    console[method](...args);
};

export const logger = {
    error: (...args) => write('error', args),
    warn: (...args) => write('warn', args),
    info: (...args) => write('info', args),
};

export default logger;
