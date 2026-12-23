"""Objective 4: runs Tasnim's XGBoost v2 model through her own prediction.py (shared_prediction.py), unchanged."""
from functools import lru_cache
import datetime as dt
import numpy as np
import pandas as pd
import xgboost as xgb

from . import shared_prediction as hers

# her groups of variables (FACTEURS), in English
NAMES = {
    'Historique de partage de ce trajet': 'How often this trip is shared',
    'Distance estimée': 'Distance',
    'Heure': 'Hour',
    'Jour': 'Day and holidays',
    'Demande habituelle dans la zone': 'Usual demand',
    'Arrondissements et types de zone': 'Boroughs and zone types',
}


@lru_cache(256)
def answer(pickup, day):
    """{destination: 24 hourly chances in %} for one pickup zone and day; same inputs as her _variables, all destinations at once."""
    t, day = hers.charger(), dt.date.fromisoformat(day)
    zones, meta = t['zones'], t['meta']
    to = sorted(z for _, group in hers._choix_zones()[1:] for z, _ in group)
    if pickup not in to:
        raise ValueError('unknown zone')
    pairs, weekday, hours = t['couples'].loc[pickup].loc[to], day.weekday(), range(24)
    X = pd.DataFrame({'heure': list(hours) * len(to)})
    X['jour_semaine'], X['weekend'], X['est_ferie'] = weekday, int(weekday >= 5), int(hers.est_ferie(day))
    for c in ('dist_estimee', 'te_couple', 'dem30_couple'):
        X[c] = pairs[c].to_numpy('float32').repeat(24)
    X['te_dep'], X['te_arr'] = np.float32(zones.te_dep[pickup]), zones.te_arr[to].to_numpy('float32').repeat(24)
    X['dem30_dep'] = np.array([t['demande'].get((pickup, weekday, h), 0) for h in hours] * len(to), 'float32')
    for c in hers.CAT:
        v = [zones[c][pickup]] * len(X) if c.endswith('dep') else zones[c][to].to_numpy().repeat(24)
        X[c] = pd.Categorical(v, categories=meta['categories'][c])
    score = t['modele'].predict(xgb.DMatrix(X[meta['variables']], enable_categorical=True))
    p = np.interp(score, meta['calibration_x'], meta['calibration_y'])
    # one decimal, and never rounded across the 50 % line where the answer changes
    pct = np.round(p * 100, 1)
    pct = np.where(p >= meta['seuil'], np.maximum(pct, 50), np.minimum(pct, 49.9)).reshape(len(to), 24)
    # measured on 2025 requests with the usual demand, the only one this page knows
    return {'chances': dict(zip(to, pct.tolist())), 'rare': [z for z, n in zip(to, pairs.trajets) if n < hers.MIN_TRAJETS],
            'score': meta['test_2025']['demande_habituelle']}


@lru_cache(256)
def factors(pickup, to, day):
    """{factor: 24 hourly effects on the model's score, compared with its average} for one trip, strongest first; her Shapley values."""
    t = hers.charger()
    X = hers._variables(t, pickup, to, dt.date.fromisoformat(day), range(24))
    effect = dict(zip(t['meta']['variables'], t['modele'].predict(X, pred_contribs=True).T))
    groups = {NAMES[name]: sum(effect[v] for v in variables) for name, variables in hers.FACTEURS.items()}
    ranked = sorted(groups.items(), key=lambda g: -np.abs(g[1]).max())
    return {'factors': [[name, np.round(e.astype(float), 3).tolist()] for name, e in ranked]}

