"""Objective 5: runs Ikhlas's decision tree (exported from obj5_modele.joblib, same nodes and thresholds)."""
from functools import lru_cache
from pathlib import Path
import numpy as np
import pandas as pd

HERE = Path(__file__).parent
OPERATORS = ('HV0003', 'HV0005')  # Uber, Lyft
T = dict(np.load(HERE / 'wait_tree.npz'))
ZONES = [int(z) for z in pd.read_csv(HERE / 'wait_zones.csv').PULocationID]
assert list(T['columns']) == ['heure_demande', 'jour_semaine', 'mois', 'weekend', 'PULocationID', 'licence_HV0003', 'licence_HV0005', 'wav_N', 'wav_Y']


def score(X):
    """The model's score for "more than 10 minutes"; it answers yes above 0.5."""
    X, node = np.asarray(X, 'float32'), np.zeros(len(X), int)
    while (go := T['left'][node] >= 0).any():
        i, n = np.nonzero(go)[0], node[go]
        node[i] = np.where(X[i, T['feature'][n]] <= T['threshold'][n], T['left'][n], T['right'][n])
    return T['yes'][node]


# measured in Ikhlas's notebook (ML5_predire, depth 12) on its 400,000 test requests
SCORE = {'accuracy': .7554, 'auc': .8363, 'recall': .7771, 'always_yes': .6432}


@lru_cache(64)
def answer(operator, accessible, month):
    """{zone: 168 scores in %, Sunday midnight first}. The model counts days from Sunday = 0."""
    if operator not in OPERATORS or not 1 <= month <= 12:
        raise ValueError('unknown operator or month')
    z, d, h = (a.ravel() for a in np.meshgrid(ZONES, range(7), range(24), indexing='ij'))
    one = np.ones(len(z))
    s = score(np.column_stack([h, d, one * month, np.isin(d, (0, 6)), z, one * (operator == 'HV0003'), one * (operator == 'HV0005'), one * (not accessible), one * accessible]))
    # one decimal, and never rounded across the 50 % line where the answer changes
    pct = np.where(s > .5, np.maximum(np.round(s * 100, 1), 50.1), np.minimum(np.round(s * 100, 1), 50))
    return {'scores': dict(zip(ZONES, pct.reshape(len(ZONES), 168).tolist())), 'score': SCORE}
