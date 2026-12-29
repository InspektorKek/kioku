const { defineConfig, globalIgnores } = require('eslint/config');
const expo = require('eslint-config-expo/flat');

const PLATFORM = ['react', 'react-native', 'react-native-*', 'expo', 'expo-*', 'expo/*', '@expo/*'];
const parentImport = { regex: '^\\.\\./', message: "Import from another folder through '@/', so that the layer is visible." };

/** Layers point one way: app → features → data → anki, domain. See CLAUDE.md. */
function layer(files, forbidden, message) {
  return {
    files,
    rules: { 'no-restricted-imports': ['error', { patterns: [{ group: forbidden, message }, parentImport] }] },
  };
}

module.exports = defineConfig([
  globalIgnores(['ios', 'android', '.tools', '.expo', 'expo-env.d.ts']),
  expo,
  // A constant and a type with one name are deliberate here; TypeScript reports real duplicates.
  { files: ['**/*.{ts,tsx}'], rules: { '@typescript-eslint/no-redeclare': 'off' } },
  layer(
    ['src/domain/**'],
    ['@/*', ...PLATFORM],
    'domain is pure TypeScript. Pass what you need as an argument, or move this code to a feature.',
  ),
  layer(
    ['src/anki/**'],
    ['@/data/*', '@/features/*', '@/ui/*', '@/app/*', ...PLATFORM],
    'anki is a pure parser. Describe what you need as an interface and implement it in a feature.',
  ),
  layer(
    ['src/courses/**'],
    ['@/data/*', '@/services', '@/features/*', '@/ui/*', '@/app/*', ...PLATFORM],
    'courses holds content only: pure TypeScript.',
  ),
  layer(
    ['src/data/**'],
    ['@/services', '@/features/*', '@/ui/*', '@/app/*', 'react', 'react-native'],
    'data knows storage only. Move screen or flow logic to a feature.',
  ),
  layer(['src/services/**'], ['@/app/*', '@/features/*', '@/ui/*'], 'services only connects ports to implementations.'),
  layer(
    ['src/features/**'],
    ['@/app/*', '@/features/*', '@expo/ui', '@expo/ui/*'],
    "Native controls come from '@/ui/kit'. Features do not know routes or each other. Use './' inside a feature; share through ui, data or domain.",
  ),
  layer(['src/ui/**'], ['@/services', '@/app/*', '@/features/*', '@/data/*'], 'ui is shared and generic. Pass data in as props.'),
  {
    files: ['src/**/*.tsx'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "JSXAttribute[name.name='testID'] > Literal",
          message: 'Take the ID from src/ui/testIDs.ts, so that flows and code cannot drift apart.',
        },
        {
          selector:
            "JSXOpeningElement[name.name=/^(Button|Pressable|TextInput|Switch|Slider|Picker)$/]:not(:has(> JSXAttribute[name.name='testID']))",
          message: 'Interactive elements need testID from src/ui/testIDs.ts.',
        },
        {
          selector: "JSXOpeningElement[name.name='ListItem']:has(> JSXAttribute[name.name='onPress']):not(:has(> JSXAttribute[name.name='testID']))",
          message: 'A tappable row needs testID from src/ui/testIDs.ts.',
        },
        {
          selector: 'Literal[value=/^#[0-9a-f]{3,8}$/i]',
          message: 'Use a system colour from src/ui/theme.ts: it adapts to dark mode and Increase Contrast.',
        },
      ],
    },
  },
]);
