#!/usr/bin/env python3
"""
Gun-Smith Studio — Automated 655-Model Geometry & Dimensional Sanity Auditor
Scans data/models/*.json and data/footprints.json for physical contradictions.
"""
import json
import pathlib
import sys
from collections import Counter

DATA_DIR = pathlib.Path('data')
MODELS_DIR = DATA_DIR / 'models'
FP_PATH = DATA_DIR / 'footprints.json'


def audit():
    footprints = {}
    if FP_PATH.exists():
        footprints = json.loads(FP_PATH.read_text(encoding='utf-8')).get('footprints', {})

    findings = []
    rule_counts = Counter()
    model_files = sorted(MODELS_DIR.glob('*.json'))

    for mp in model_files:
        doc = json.loads(mp.read_text(encoding='utf-8'))
        mid = doc.get('id', mp.stem)
        issues = []

        fid = doc.get('footprintId')
        if not fid or (footprints and fid not in footprints):
            issues.append(('missing_footprint', f'footprintId={fid!r} not in footprints.json'))

        breech = doc.get('breechOD_in')
        mid_od = doc.get('midBarrelOD_in')
        muzzle = doc.get('muzzleOD_in')
        if all(isinstance(v, (int, float)) for v in (breech, mid_od, muzzle)):
            if muzzle > breech + 0.02:
                issues.append(('inverted_barrel_taper', f'muzzleOD ({muzzle}") > breechOD ({breech}")'))
            if mid_od > breech + 0.02:
                issues.append(('mid_barrel_bulge', f'midBarrelOD ({mid_od}") > breechOD ({breech}")'))

        bbl = doc.get('barrelLength_in')
        oal = doc.get('overallLength_in')
        rec_l = doc.get('receiverLength_in')
        if all(isinstance(v, (int, float)) for v in (bbl, oal)) and oal <= bbl:
            issues.append(('oal_shorter_than_barrel', f'OAL ({oal}") <= barrel ({bbl}")'))

        screws = doc.get('actionScrews') or {}
        fx, rx, c2c = screws.get('frontX_in'), screws.get('rearX_in'), screws.get('centerToCenter_in')
        if all(isinstance(v, (int, float)) for v in (fx, rx, c2c)):
            calc = abs(fx - rx)
            if abs(calc - c2c) > 0.20:
                issues.append(('screw_c2c_mismatch', f'|frontX({fx})-rearX({rx})|={calc:.2f}" vs C2C={c2c:.2f}"'))
            if isinstance(rec_l, (int, float)) and abs(rx) > rec_l + 2.0:
                issues.append(('rear_screw_past_tang', f'rearX ({rx}") extends >2" behind receiver ({rec_l}")'))

        li = doc.get('lowerInlet') or {}
        m_start, m_end, m_depth, m_w = li.get('magWellStartX_in'), li.get('magWellEndX_in'), li.get('magWellDepth_in'), li.get('magWellWidth_in')
        rec_w = doc.get('receiverWidth_in')
        if isinstance(m_start, (int, float)) and isinstance(m_end, (int, float)) and m_end <= m_start:
            issues.append(('inverted_magwell_x', f'magWellEndX ({m_end}") <= magWellStartX ({m_start}")'))
        if isinstance(m_w, (int, float)) and isinstance(rec_w, (int, float)) and m_w > rec_w + 0.15:
            issues.append(('mag_wider_than_receiver', f'magWidth ({m_w}") > receiverWidth ({rec_w}")'))
        if isinstance(m_depth, (int, float)) and (m_depth < 0.6 or m_depth > 3.8):
            issues.append(('extreme_mag_depth', f'magWellDepth={m_depth}"'))

        oem = doc.get('oemStock') or {}
        lop, dc, dh = oem.get('lop_in'), oem.get('dropComb_in'), oem.get('dropHeel_in')
        if isinstance(lop, (int, float)) and not (11.5 <= lop <= 16.0):
            issues.append(('extreme_lop', f'lop_in={lop}"'))
        if isinstance(dc, (int, float)) and isinstance(dh, (int, float)) and dh < dc - 0.15:
            issues.append(('heel_higher_than_comb', f'dropHeel ({dh}") < dropComb ({dc}")'))

        if issues:
            for code, _ in issues:
                rule_counts[code] += 1
            findings.append({'id': mid, 'make': doc.get('make', ''), 'model': doc.get('model', ''), 'issues': [f'{c}: {m}' for c, m in issues]})

    report = {
        'models_scanned': len(model_files),
        'models_with_findings': len(findings),
        'rule_counts': dict(rule_counts.most_common()),
        'findings': findings,
    }
    (DATA_DIR / 'audit_report.json').write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')

    print('=== Gun-Smith Studio Model Audit ===')
    print(f'Scanned: {len(model_files)} models | Flagged: {len(findings)}')
    for rule, cnt in rule_counts.most_common():
        print(f'  - {rule}: {cnt}')
    for item in findings[:10]:
        print(f"  * {item['id']} ({item['make']} {item['model']}): {'; '.join(item['issues'])}")
    return 0


if __name__ == '__main__':
    sys.exit(audit())
