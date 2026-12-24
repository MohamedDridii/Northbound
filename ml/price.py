"""Objective 3: runs Emna's XGBoost model through her own prediction.py (price_prediction.py), unchanged."""
from functools import lru_cache
from pathlib import Path
import pandas as pd

from . import price_prediction as prediction

DATA = Path(__file__).parent / 'price_data'
OPERATORS = {'HV0003': 'Uber', 'HV0005': 'Lyft'}
NAMES = {'Arbre de décision': 'Decision tree', 'Repère : prix moyen du trajet': 'Usual price of the trip',
         'SVM RBF (20 000 courses)': 'SVM, RBF kernel', 'SVM linéaire': 'SVM, linear', 'Régression linéaire': 'Linear regression'}
ROLES = {'Final': 'chosen', 'Baseline': 'baseline', 'Comparé': 'compared'}


@lru_cache(None)
def errors():
    """Average error on 2025 rides, by pickup borough and operator (same as services.erreur_typique)."""
    f = pd.read_csv(DATA / 'obj3_fait_courses.csv')
    g = f[f.mois >= '2025'].groupby(['bor_dep', 'operateur'])[['s_ae', 'n']].sum()
    return (g.s_ae / g.n).to_dict()


@lru_cache(None)
def score():
    """How good the model is on 2025 rides, next to the usual price of the trip, and the nine algorithms compared."""
    f = pd.read_csv(DATA / 'obj3_fait_courses.csv')
    s = f[f.mois >= '2025'].sum(numeric_only=True)
    spread = s.s_reel2 - s.s_reel ** 2 / s.n
    models = pd.read_csv(DATA / 'obj3_modeles.csv').sort_values('mae_val')
    return {'rides': int(s.n),
            'error': [round(s.s_ae / s.n, 2), round(s.s_ae_rep / s.n, 2)],
            'within5': [round(s.n_5 / s.n, 3), round(s.n_5_rep / s.n, 3)],
            'r2': [round(1 - s.s_se / spread, 3), round(1 - s.s_se_rep / spread, 3)],
            'models': [[NAMES.get(m.modele, m.modele), m.mae_val, ROLES[m.role]] for m in models.itertuples()]}


@lru_cache(256)
def answer(operator, pickup, day, temperature=None, rain=None):
    """{destination: 24 hourly prices} for one pickup zone and day, with the usual 2024 prices."""
    params, zones, trips, model = prediction.charger(DATA)
    places = zones[~zones.arrondissement.isin(['Inconnu', 'Hors de New York'])]
    if operator not in OPERATORS or pickup not in places.index:
        raise ValueError('unknown operator or zone')
    day, usual = pd.Timestamp(day).normalize(), params['meteo_mediane']
    temperature = usual['temperature'] if temperature is None else temperature
    rain = usual['pluie'] if rain is None else rain
    to = list(places.index)
    ask = pd.DataFrame({'request_datetime': [day + pd.Timedelta(hours=h) for _ in to for h in range(24)], 'PULocationID': pickup,
                        'DOLocationID': [z for z in to for _ in range(24)], 'hvfhs_license_num': operator,
                        'temperature': temperature, 'pluie': rain, 'neige': usual['neige']})
    p = model.predict(prediction.preparer(ask, params, zones, trips)).clip(0).astype(float).round(2).reshape(len(to), 24)
    seen = trips.loc[pickup] if pickup in trips.index.get_level_values(0) else trips.iloc[:0].droplevel(0)
    err = errors().get((places.arrondissement[pickup], OPERATORS[operator]))
    return {'prices': dict(zip(map(int, to), p.tolist())), 'usual': {int(z): [round(r.moyenne, 2), int(r.nb)] for z, r in seen.iterrows()},
            'error': err and round(err, 2), 'weather': [temperature, rain], 'score': score()}
