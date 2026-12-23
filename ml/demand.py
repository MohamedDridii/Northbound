"""Objective 1: runs the trained LightGBM model for the 7 days after the last known hour.

  python demand.py build DATASET_FOLDER   copy the model and keep the last 4 weeks of rides (all the model needs)
  python demand.py check DATASET_FOLDER   compare with the notebook, and with the real rides of July 2025
"""
import sys, shutil
from functools import lru_cache
from pathlib import Path
import lightgbm as lgb
import pandas as pd
from pandas.tseries.holiday import USFederalHolidayCalendar

HERE = Path(__file__).parent
MODEL, HISTORY = HERE / 'demand_model.txt', HERE / 'demand_history.parquet'
SERVICES = ('Yellow', 'Green', 'HVFHV')
WEEK = pd.Timedelta(weeks=1)


@lru_cache(None)
def load():
    model = lgb.Booster(model_file=str(MODEL))
    return model, pd.read_parquet(HISTORY)


@lru_cache(None)
def week(service):
    """(first hour, {zone: 168 forecasts}, {zone: the 168 real hours just before})"""
    if service not in SERVICES:
        raise ValueError('unknown service')
    model, h = load()
    h = h[h.service == service]
    past = h.pivot(index='datetime', columns='zone', values='rides')
    hours = pd.date_range(past.index[-1] + pd.Timedelta(hours=1), periods=168, freq='h')
    ago = [past.reindex(hours - WEEK * k).to_numpy('float32') for k in (1, 2, 3, 4)]
    # same 11 inputs, in the same order, as section 15 of ML1_training.ipynb
    info = h.drop_duplicates('zone').set_index('zone').loc[past.columns]
    n, z = len(hours), len(past.columns)
    t = hours.repeat(z)
    X = pd.DataFrame({'service': service, 'zone': list(past.columns) * n, 'hour': t.hour, 'day_number': t.dayofweek,
                      'is_weekend': (t.dayofweek >= 5).astype(int), 'month': t.month,
                      'is_holiday': t.normalize().isin(USFederalHolidayCalendar().holidays(hours[0], hours[-1])).astype(int),
                      'borough': list(info.borough) * n, 'zone_type': list(info.zone_type) * n,
                      'rides_last_week': ago[0].ravel(), 'avg_last_4_weeks': (sum(ago) / 4).ravel()})
    # the model file remembers the category lists it was trained with
    for col, cats in zip(('service', 'zone', 'borough', 'zone_type'), model.pandas_categorical):
        X[col] = pd.Categorical(X[col], categories=cats)
    pred = model.predict(X).reshape(n, z).round().astype(int)
    columns = [int(c) for c in past.columns]
    return hours[0], dict(zip(columns, pred.T.tolist())), dict(zip(columns, ago[0].astype(int).T.tolist()))


def answer(service):
    start, forecast, before = week(service)
    return {'start': start.isoformat(), 'forecast': forecast, 'before': before}


def build(data):
    out = Path(data) / 'ml1_output'
    shutil.copy(out / 'ml1_model_lightgbm.txt', MODEL)
    df = pd.read_parquet(out / 'ml1_training_data.parquet', columns=['datetime', 'service', 'zone', 'borough', 'zone_type', 'rides'])
    df[df.datetime > df.datetime.max() - 4 * WEEK].to_parquet(HISTORY, index=False)
    print('history', HISTORY.stat().st_size // 1024, 'KB')


def check(data):
    start, f, _ = week('Yellow')
    days = [sum(f[161][d * 24:d * 24 + 24]) for d in range(7)]
    print('zone 161, Yellow:', days)
    assert days == [6968, 7410, 7331, 1975, 3895, 3118, 5789], 'differs from the notebook'
    for s, p, col in (('Yellow', 'yellow', 'tpep_pickup_datetime'), ('Green', 'green', 'lpep_pickup_datetime')):
        start, f, before = week(s)
        r = pd.read_parquet(Path(data) / f'2025/juillet/{p}_tripdata_2025-07.parquet', columns=[col, 'PULocationID'])
        r = r[(r[col] >= start) & (r[col] < start + WEEK) & r.PULocationID.isin(f)]
        real = r.groupby([r[col].dt.floor('h'), 'PULocationID']).size().unstack(fill_value=0)
        real = real.reindex(index=pd.date_range(start, periods=168, freq='h'), columns=list(f), fill_value=0)
        err = lambda g: abs(pd.DataFrame(g, index=real.index) - real).to_numpy()
        for name, g in (('model', f), ('same as last week', before)):
            print(f"{s:7}{name:18} real {real.to_numpy().sum():>8,}  said {sum(map(sum, g.values())):>8,}  off by {err(g).mean():.2f} per zone and hour, error {err(g).sum() / real.to_numpy().sum():.1%}")


if __name__ == '__main__':
    {'build': build, 'check': check}[sys.argv[1]](sys.argv[2])
