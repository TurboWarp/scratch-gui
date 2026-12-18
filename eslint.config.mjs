import {defineConfig, globalIgnores} from 'eslint/config';
import {fixupPluginRules} from '@eslint/compat';
import js from '@eslint/js';
import react from 'eslint-plugin-react';
import globals from 'globals';

export default defineConfig(
    globalIgnores([
        'build/',
        'dist/',
        'test/',
        'src/examples/',
        'src/addons/ScratchAddons/',
        'src/addons/addons/',
        'src/addons/libraries/',
        'src/addons/api-libraries/',
        'src/addons/generated/',
        'src/generated/'
    ]),

    {
        files: ['**/*.{js,jsx,mjs}'],
        extends: [js.configs.recommended],
        rules: {
            'no-unused-vars': ['error', {
                args: 'none',
                caughtErrors: 'none',
                varsIgnorePattern: '^_',
                ignoreRestSiblings: true
            }]
        }
    },

    {
        files: [
            '*.js',
            'scripts/**/*.js',
            'src/addons/pull.js',
            'src/lib/tw-recolor/build.js'
        ],
        languageOptions: {
            sourceType: 'commonjs',
            globals: globals.node
        }
    },
    {
        files: ['**/*.mjs'],
        languageOptions: {
            sourceType: 'module',
            globals: globals.nodeBuiltin
        }
    },

    {
        files: ['src/**/*.{js,jsx}'],
        ignores: ['src/addons/pull.js', 'src/lib/tw-recolor/build.js'],
        plugins: {
            // eslint-plugin-react still calls context methods that ESLint 10 removed
            react: fixupPluginRules(react)
        },
        languageOptions: {
            sourceType: 'module',
            parserOptions: {
                ecmaFeatures: {
                    jsx: true
                }
            },
            globals: {
                ...globals.browser,
                ...globals.commonjs,
                process: 'readonly'
            }
        },
        settings: {
            react: {
                version: '16.2'
            }
        },
        rules: {
            // Without these, no-unused-vars and no-undef don't understand JSX
            'react/jsx-uses-react': 'error',
            'react/jsx-uses-vars': 'error',
            'react/jsx-no-undef': 'error',
            'react/jsx-key': 'error',
            'react/jsx-no-duplicate-props': 'error',
            'react/react-in-jsx-scope': 'error',
            'react/no-direct-mutation-state': 'error',
            'react/require-render-return': 'error',
            'react/jsx-no-comment-textnodes': 'error',
            'react/no-danger-with-children': 'error',
            'react/no-string-refs': 'error',
            'react/jsx-no-literals': 'error'
        }
    }
);
