"""Check consistency of a project record. Does NOT grade aesthetics or verify evidence authenticity."""
import json, sys
from pathlib import Path

APPROVED = {'confirmed', 'delegated'}
STATES = {'not-started','in-progress','ready','blocked','unverified','ready-for-creator-review','creator-approved'}

def check(record):
    errors=[]
    if not isinstance(record,dict): return ['record must be an object']
    for k in ('project','mode','creator_intent','direction','brief','production','review','publication'):
        if k not in record: errors.append(f'missing {k}')
    if errors: return errors
    for key in ('creator_intent','direction','brief','production','review','publication'):
        if not isinstance(record[key],dict): errors.append(f'{key} must be an object')
    if errors: return errors
    a,b,c,d,e,p=(record[k] for k in ('creator_intent','direction','brief','production','review','publication'))
    for key,gate in (('creator_intent',a),('direction',b)):
        if gate.get('status') not in APPROVED|{'pending'}: errors.append(f'{key}: invalid status')
        if gate.get('status') in APPROVED and not gate.get('source'): errors.append(f'{key}: approval/delegation requires source')
    if b.get('status') in APPROVED and a.get('status') not in APPROVED: errors.append('direction approved before intent')
    if c.get('status')=='ready' and (not c.get('path') or b.get('status') not in APPROVED): errors.append('ready brief requires approved direction and path')
    for k,g in (('brief',c),('production',d),('review',e)):
        if g.get('status') not in STATES: errors.append(f'{k}: invalid status')
    if d.get('status') in {'in-progress','ready','ready-for-creator-review','creator-approved'}:
        if not d.get('requested'): errors.append('production not requested')
        if a.get('status') not in APPROVED or b.get('status') not in APPROVED or c.get('status')!='ready': errors.append('production before required gates')
    ready = e.get('status') in {'ready','ready-for-creator-review','creator-approved'}
    if ready:
        if e.get('hard_failures'): errors.append('review ready with hard failures')
        if not e.get('evidence'): errors.append('review ready without evidence records')
        if e.get('unverified'): errors.append('review ready with unresolved verification gaps')
    if e.get('status')=='creator-approved' and not e.get('creator_approval_source'): errors.append('creator approval has no source')
    if p.get('published'):
        if not p.get('requested') or not p.get('rights_checked') or not p.get('private_data_checked'): errors.append('publication without authorization or checks')
        if not p.get('verified_url'): errors.append('publication has no verified URL')
    for k in ('research','templates'):
        items=record.get(k,[])
        if not isinstance(items,list): errors.append(f'{k} must be array'); continue
        for idx,item in enumerate(items):
            if not isinstance(item,dict): errors.append(f'{k}[{idx}] must be object'); continue
            if item.get('status') not in {'viewed','docs-only','unavailable','run-verified'}: errors.append(f'{k}[{idx}]: evidence status missing/invalid')
            if not item.get('source'): errors.append(f'{k}[{idx}]: missing source')
            if item.get('status')=='run-verified' and not item.get('run_evidence'): errors.append(f'{k}[{idx}]: run verification missing evidence')
            if item.get('reuse')=='redistribute' and item.get('rights')!='verified': errors.append(f'{k}[{idx}]: redistribution rights not verified')
    return errors

if __name__=='__main__':
    if len(sys.argv)!=2: sys.exit('Usage: python3 scripts/check_project.py PROJECT_RECORD.json')
    try: data=json.loads(Path(sys.argv[1]).read_text(encoding='utf-8'))
    except (OSError,ValueError) as ex: sys.exit(str(ex))
    errs=check(data)
    if errs:
        print('\n'.join('FAIL: '+x for x in errs)); sys.exit(1)
    print('PASS: record consistency only; no verification of artistic quality, claims, or external permissions.')
