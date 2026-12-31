"""Objective 6: runs the trained XGBoost model on March 2025, the month it had never seen, next to what really happened.

The share is the taxis' part of the rides in the team's sample, which keeps nearly every taxi ride but about 1 in 20 of the others.
"""
import json
from functools import lru_cache
from pathlib import Path

import pandas as pd
import xgboost as xgb

DATA = Path(__file__).parent / 'taxi_share_data'
INFO = json.loads((DATA / 'model.json').read_text())
KINDS = ['arrondissement', 'segment_zone']


@lru_cache(None)
def month():
    """Every zone and part of the day of the month, with the model's share. Same inputs, in the same order, as in training."""
    model = xgb.Booster(model_file=str(DATA / 'model.ubj'))
    d = pd.read_parquet(DATA / 'march_2025.parquet')
    X = pd.get_dummies(d.drop(columns=['zone_id', 'date', 'n_total', 'part_taxi']), columns=KINDS, dtype=int)
    X = X.reindex(columns=INFO['columns'], fill_value=0).astype(float)
    return d.assign(predicted=model.predict(xgb.DMatrix(X)))


@lru_cache(None)
def score():
    d = month()
    return {'error': round(float((d.predicted - d.part_taxi).abs().mean()) * 100, 1), 'naive': INFO['naive_error'],
            'leader': round(float(((d.predicted > .5) == (d.part_taxi > .5)).mean()), 3)}


@lru_cache(None)
def types():
    z = pd.read_csv(DATA / 'zone_types.csv')
    return dict(zip(z.zone_id.tolist(), z.segment_km.tolist()))


@lru_cache(31)
def answer(day):
    """{zone: [5 predicted shares, 5 real shares]} in %, from night to evening; None where too few rides were seen."""
    d = month()
    d = d[d.date == day]
    if d.empty:
        raise ValueError('day outside March 2025')
    zones = {}
    for r in d.itertuples():
        p, real = zones.setdefault(int(r.zone_id), [[None] * 5, [None] * 5])
        p[r.tranche], real[r.tranche] = round(float(r.predicted) * 100, 1), round(r.part_taxi * 100, 1)
    return {'zones': zones, 'types': types(), 'score': score()}
