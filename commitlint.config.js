export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    // Subjects may be German, where nouns are capitalised; the lower-case rule would reject correct German.
    // Type, scope, length and format stay enforced.
    'subject-case': [0],
  },
};
