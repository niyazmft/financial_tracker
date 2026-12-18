const fs = require('fs/promises');
const path = require('path');
const handlebars = require('handlebars');

const TEMPLATE_DIR = path.join(__dirname, '../templates');
const TEMPLATE_NAME_PATTERN = /^[a-zA-Z0-9_-]+$/;

/**
 * Loads and compiles a Handlebars template.
 * @param {string} templateName - The name of the template file (without extension).
 * @param {object} context - Variables to inject into the template.
 * @returns {Promise<string>} The compiled HTML string.
 */
const compileTemplate = async (templateName, context) => {
    if (typeof templateName !== 'string' || !TEMPLATE_NAME_PATTERN.test(templateName)) {
        throw new Error('Invalid email template name.');
    }
    try {
        // The template name is restricted to [a-zA-Z0-9_-]+ above, so the
        // resolved path cannot escape TEMPLATE_DIR.
        // nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal
        const filePath = path.join(TEMPLATE_DIR, `${templateName}.hbs`);
        const templateSource = await fs.readFile(filePath, 'utf-8');
        const template = handlebars.compile(templateSource);
        
        // Add common variables
        const commonContext = {
            appName: 'FinTrack',
            year: new Date().getFullYear(),
            ...context
        };

        return template(commonContext);
    } catch (error) {
        console.error(`Error compiling template ${templateName}:`, error);
        throw new Error('Failed to generate email content.', { cause: error });
    }
};

module.exports = {
    compileTemplate
};
