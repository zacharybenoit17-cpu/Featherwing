#!/usr/bin/env python3
"""Bundles Featherwing into a single self-contained offline HTML file."""

import os
import re

ROOT = os.path.dirname(os.path.abspath(__file__))
MODULES = [
    'data.js', 'util.js', 'state.js', 'models.js', 'world.js', 'audio.js',
    'interior.js', 'farming.js', 'ducks.js', 'wildlife.js', 'villagers.js', 'quests.js',
    'controls.js', 'ui.js', 'main.js',
]


def transform_three(src):
    matches = list(re.finditer(r'^\s*export\s*\{', src, flags=re.MULTILINE))
    assert len(matches) == 1, f"Expected 1 export block in three.module.js, found {len(matches)}"
    m = matches[0]
    body = src[:m.start()] + src[m.start():].replace('export {', 'return {', 1)
    assert not re.search(r'^\s*(import|export)\b', body, flags=re.MULTILINE), "Stray import/export in three.module.js"
    return f"__define('three', function() {{\n{body}\n}});\n"


def transform_module(fname, src):
    exports = {}

    # 1. Side-effect imports: import './audio.js';
    src = re.sub(
        r"^\s*import\s+['\"]([^'\"]+)['\"]\s*;?",
        lambda m: f"__req('{m.group(1)}');",
        src,
        flags=re.MULTILINE,
    )

    # 2. Namespace imports: import * as NAME from 'spec';
    src = re.sub(
        r"^\s*import\s+\*\s+as\s+([A-Za-z_$][\w$]*)\s+from\s+['\"]([^'\"]+)['\"]\s*;?",
        lambda m: f"const {m.group(1)} = __req('{m.group(2)}');",
        src,
        flags=re.MULTILINE,
    )

    # 3. Named imports (single or multi-line): import { a, b as c } from 'spec';
    def repl_named_imp(m):
        inner = re.sub(r'\bas\b', ':', m.group(1))
        inner = re.sub(r'\s+', ' ', inner).strip().rstrip(',')
        return f"const {{ {inner} }} = __req('{m.group(2)}');"

    src = re.sub(
        r"^\s*import\s*\{([^}]+)\}\s*from\s*['\"]([^'\"]+)['\"]\s*;?",
        repl_named_imp,
        src,
        flags=re.MULTILINE | re.DOTALL,
    )

    # 4. Declaration exports: export const/let/var/function/class NAME
    def repl_decl_exp(m):
        kind, name = m.group(1), m.group(2)
        exports[name] = name
        return f"{kind} {name}"

    src = re.sub(
        r"^\s*export\s+(?:async\s+)?(const|let|var|function|class)\s+([A-Za-z_$][\w$]*)",
        repl_decl_exp,
        src,
        flags=re.MULTILINE,
    )

    # 5. Export lists: export { a, b as c };
    def repl_list_exp(m):
        for part in m.group(1).split(','):
            part = part.strip()
            if not part:
                continue
            if ' as ' in part:
                local, exp_name = [x.strip() for x in part.split(' as ', 1)]
            else:
                local = exp_name = part
            exports[exp_name] = local
        return ''

    src = re.sub(
        r"^\s*export\s*\{([^}]+)\}\s*;?",
        repl_list_exp,
        src,
        flags=re.MULTILINE | re.DOTALL,
    )

    stray = re.findall(r'^\s*(import|export)\b.*$', src, flags=re.MULTILINE)
    assert not stray, f"Untransformed import/export in {fname}: {stray}"

    ret_entries = ', '.join(k if k == v else f"{k}: {v}" for k, v in exports.items())
    return f"__define('./{fname}', function(__req) {{\n{src}\nreturn {{ {ret_entries} }};\n}});\n"


def main():
    html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
    css = open(os.path.join(ROOT, 'style.css'), encoding='utf-8').read()
    three_src = open(os.path.join(ROOT, 'lib', 'three.module.js'), encoding='utf-8').read()

    parts = [
        "(function() {\n"
        "  'use strict';\n"
        "  const __factories = Object.create(null);\n"
        "  const __cache = Object.create(null);\n"
        "  function __define(id, fn) { __factories[id] = fn; }\n"
        "  function __req(id) {\n"
        "    if (!__cache[id]) {\n"
        "      if (!__factories[id]) throw new Error('Missing module: ' + id);\n"
        "      __cache[id] = __factories[id](__req) || {};\n"
        "    }\n"
        "    return __cache[id];\n"
        "  }\n",
        transform_three(three_src),
    ]

    for mod in MODULES:
        src = open(os.path.join(ROOT, 'js', mod), encoding='utf-8').read()
        parts.append(transform_module(mod, src))

    parts.append("  __req('./main.js');\n})();\n")
    bundle_js = '\n'.join(parts).replace('</script', '<\\/script')

    # Inline CSS
    out_html = html.replace(
        '<link rel="stylesheet" href="style.css">',
        f'<style>\n{css}\n</style>',
    )
    # Remove importmap
    out_html = re.sub(
        r'\s*<script\s+type="importmap">.*?</script>',
        '',
        out_html,
        flags=re.DOTALL,
    )
    # Inline classic bundled script
    out_html = out_html.replace(
        '<script type="module" src="./js/main.js"></script>',
        f'<script>\n{bundle_js}\n</script>',
    )

    out_path = os.path.join(ROOT, 'featherwing-standalone.html')
    with open(out_path, 'w', encoding='utf-8') as f:
        f.write(out_html)
    print(f"Built {out_path} ({len(out_html):,} bytes)")


if __name__ == '__main__':
    main()
