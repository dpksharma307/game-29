import path from 'node:path';
import { AST_NODE_TYPES, ESLintUtils, type TSESTree } from '@typescript-eslint/utils';

/**
 * The import table from specs/tech-stack.md. Anything not listed is forbidden.
 * An entry may name a folder or one file in it. Imports within a folder are always allowed.
 */
const LIMITS: Record<string, { any: string[]; typesOnly: string[]; packages: string[] }> = {
  engine: { any: [], typesOnly: [], packages: [] },
  bots: { any: ['engine/cards'], typesOnly: ['engine'], packages: [] },
  match: { any: ['engine', 'bots'], typesOnly: [], packages: [] },
  server: { any: ['match', 'bots', 'engine'], typesOnly: [], packages: ['cloudflare:workers'] },
  voice: { any: ['match'], typesOnly: ['engine'], packages: [] },
  ui: { any: ['match', 'voice'], typesOnly: ['engine'], packages: ['react', 'react-dom'] },
};

const covers = (entry: string, target: string) =>
  target === entry || target.startsWith(`${entry}/`);

type ModuleStatement =
  | TSESTree.ImportDeclaration
  | TSESTree.ExportNamedDeclaration
  | TSESTree.ExportAllDeclaration;

function isTypeOnly(node: ModuleStatement): boolean {
  if (node.type === AST_NODE_TYPES.ImportDeclaration) {
    return (
      node.importKind === 'type' ||
      (node.specifiers.length > 0 &&
        node.specifiers.every((s) => s.type === AST_NODE_TYPES.ImportSpecifier && s.importKind === 'type'))
    );
  }
  return node.exportKind === 'type';
}

export const folderLimits = ESLintUtils.RuleCreator.withoutDocs({
  meta: {
    type: 'problem',
    schema: [],
    defaultOptions: [],
    messages: {
      forbidden:
        'src/{{folder}} may not import {{target}}. See the folder table in specs/tech-stack.md.',
      typesOnly:
        'src/{{folder}} may import only types from {{target}}. See the folder table in specs/tech-stack.md.',
      unknownFolder: 'Every source file must be in one of these folders: {{folders}}.',
      notText: 'Import paths must be plain text, so that folder limits can be checked.',
    },
  },
  create(context) {
    const src = path.join(context.cwd, 'src');
    const file = path.relative(src, context.filename).split(path.sep).join('/');
    if (file.startsWith('../')) return {};

    const folder = file.split('/')[0] ?? '';
    const limits = LIMITS[folder];
    if (!limits || !file.includes('/')) {
      return {
        Program(node) {
          context.report({
            node,
            messageId: 'unknownFolder',
            data: { folders: Object.keys(LIMITS).join(', ') },
          });
        },
      };
    }

    function check(node: TSESTree.Node, source: TSESTree.Node, typeOnly: boolean) {
      if (source.type !== AST_NODE_TYPES.Literal || typeof source.value !== 'string') {
        context.report({ node, messageId: 'notText' });
        return;
      }
      const text = source.value;
      if (!limits) return;

      if (!text.startsWith('.')) {
        if (!limits.packages.some((name) => covers(name, text))) {
          context.report({ node, messageId: 'forbidden', data: { folder, target: text } });
        }
        return;
      }

      const target = path.posix
        .join(path.posix.dirname(file), text)
        .replace(/\.(?:[cm]?[jt]sx?)$/, '');
      if (covers(folder, target) || limits.any.some((entry) => covers(entry, target))) return;

      const typesAllowed = limits.typesOnly.some((entry) => covers(entry, target));
      if (typesAllowed && typeOnly) return;
      context.report({
        node,
        messageId: typesAllowed ? 'typesOnly' : 'forbidden',
        data: { folder, target: target.startsWith('..') ? text : `src/${target}` },
      });
    }

    const checkStatement = (node: ModuleStatement) => {
      if (node.source) check(node, node.source, isTypeOnly(node));
    };

    return {
      ImportDeclaration: checkStatement,
      ExportNamedDeclaration: checkStatement,
      ExportAllDeclaration: checkStatement,
      ImportExpression: (node) => {
        check(node, node.source, false);
      },
      TSImportType: (node) => {
        check(node, node.source, true);
      },
    };
  },
});
