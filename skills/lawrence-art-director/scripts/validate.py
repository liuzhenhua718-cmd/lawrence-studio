"""Offline static packaging validation; no model, network, or visual QA."""
from pathlib import Path
import json,re,sys
root=Path(__file__).resolve().parents[1]
styles=['cosmographia','dark-deco','eastern-poetry','painterly-worlds','editorial-collage','cinematic-motion','microcosm']
refs=['intake','research','aesthetic-dna','style-router','studio-library','production','review','evolution','operating-modes','research-playbook','visual-grammar','interaction-and-motion','implementation-patterns','diagnostic-atlas']
templates=['creative-brief.md','agent-handoff.md','review-report.md','decision-record.md','research-board.md','style-profile.md','prompt-kit.md','project-record.json']
required=['SKILL.md','README.md','NOTICE.md','CHANGELOG.md','EDITION.md','examples/reference-cards.md','examples/worked-cases.md','evals/README.md','evals/scenarios.json','scripts/check_project.py','scripts/test_checks.py','scripts/validate.py']+[f'references/{x}.md' for x in refs]+[f'references/styles/{x}.md' for x in styles]+[f'assets/templates/{x}' for x in templates]
for f in required:
    p=root/f; assert p.is_file() and p.stat().st_size>0,f'Missing {f}'
manifest=(root/'SKILL.md').read_text(encoding='utf-8'); assert manifest.startswith('---\n')
front=manifest.split('---',2)[1]; assert re.search(r'^name: lawrence-art-director$',front,re.M)
assert root.name=='lawrence-art-director','skill directory must match name'
desc=re.search(r'^description: (.+)$',front,re.M); assert desc and 1<=len(desc.group(1))<=1024
assert 'version: "2.0.0"' in front
assert len(manifest.splitlines())<500
try:
    import yaml
except ImportError: yaml=None
if yaml:
    parsed=yaml.safe_load(front); assert parsed['name']==root.name and parsed['metadata']['version']=='2.0.0'
for path in re.findall(r'`((?:references|assets/templates|evals|scripts)/[^`]+\.(?:md|json|py))`',manifest):
    assert (root/path).is_file(),f'Broken SKILL.md path {path}'
example=(root/'examples/reference-cards.md').read_text(encoding='utf-8')
for path in re.findall(r'`(\.\./assets/visual-references/[^`]+\.jpg)`',example):
    assert (root/'examples'/path).is_file(),f'Missing visual {path}'
scenarios=json.loads((root/'evals/scenarios.json').read_text(encoding='utf-8')); assert len(scenarios)==24 and len({s['id'] for s in scenarios})==24
assert all(s.get('input') and s.get('expect') for s in scenarios)
for name in styles:
    content=(root/f'references/styles/{name}.md').read_text(encoding='utf-8'); assert '验收' in content and 'V2' in content
edition=(root/'EDITION.md').read_text(encoding='utf-8').splitlines()[0]
images=list(root.rglob('*.jpg'))+list(root.rglob('*.png'))+list(root.rglob('*.webp'))
if 'public-ready' in edition:
    assert not images,'public-ready must not bundle images'
    assert not list(root.rglob('*.mp4')),'public-ready must not bundle videos'
    for path in root.rglob('*.md'):
        assert '/Users/' not in path.read_text(encoding='utf-8'),f'private path in {path}'
else: assert len(images)==12, f'expected 12 internal visual references, found {len(images)}'
print(f'PASS: {len(required)} required files, {len(styles)} profiles, {len(scenarios)} behavioral scenarios, {len(images)} bundled visual references. {edition}. Static checks only.')
