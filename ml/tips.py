"""Objective 2: what Rayen's gradient boosting did on 2025 rides it had never seen.

Only the results of the model were exported, not the model itself, so this page cannot predict a new ride.
"""
import json
from functools import lru_cache
from pathlib import Path

import pandas as pd

DATA = Path(__file__).parent / 'tips_data'
OPERATORS = ('HV0003', 'HV0005')  # Uber, Lyft
NAMES = {'base_passenger_fare': 'Base fare', 'type_dep': 'Type of pickup zone', 'prix_par_mile': 'Price per mile', 'heure': 'Hour',
         'bor_dep': 'Pickup borough', 'bor_arr': 'Drop-off borough'}
COUNTS = ['n', 'n_pourboire', 'vp', 'n_pred']  # rides, with a tip, tips the model found, rides it said yes to


@lru_cache(None)
def answer(operator):
    """Counts for every pickup zone, and the rides at each score from 0 to 99 for the threshold slider."""
    if operator not in OPERATORS:
        raise ValueError('unknown operator')
    read = lambda name: pd.read_csv(DATA / f'obj2_{name}.csv')
    mine = lambda f: f[(f.periode == 'Test 2025') & (f.licence == operator)]
    zones, scores = mine(read('fait_zones')), mine(read('fait_scores'))
    at = scores.set_index('case_score')[['n_pos', 'n_neg']].reindex(range(100), fill_value=0)
    total, factors = zones.sum(numeric_only=True), read('importance')
    return {'zones': dict(zip(zones.PULocationID.tolist(), zones[COUNTS].values.tolist())),
            'all': total[COUNTS].astype(int).tolist(),
            'rule': [round(total.b_vp / total.n_pourboire, 3), round(total.b_vp / (total.b_vp + total.b_fp), 3)],
            'threshold': json.loads((DATA / 'obj2_meta.json').read_text())['seuil'],
            'tip': at.n_pos.tolist(), 'none': at.n_neg.tolist(),
            'factors': [[NAMES[f.variable], f.baisse_auc] for f in factors.itertuples()]}
