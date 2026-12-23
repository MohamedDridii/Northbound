"""Simulateur : estimer le prix d'une nouvelle demande avec le modèle final de l'objectif 3.

Reproduit, sans le notebook, la préparation des étapes 8, 9, 13 et 18 :
variables de temps, arrondissement et type des zones, prix habituels appris sur 2024
(zone de départ, zone d'arrivée, trajet lissé) et colonnes oui/non.

Fichiers lus dans data/ml/obj3/ (écrits par export_obj3.py) :
  obj3_sim_modele.ubj        modèle XGBoost final (format natif, sans pickle)
  obj3_sim_parametres.json   colonnes, moyenne 2024, lissage, météo médiane, jours fériés
  obj3_sim_zones.csv         zone_id, zone, arrondissement, type_zone, te_dep, te_arr
  obj3_sim_trajets.csv       PULocationID, DOLocationID, moyenne, nb

Le simulateur a besoin du paquet xgboost. S'il manque, la page l'indique sans planter.
"""
import json
from datetime import date, datetime
from functools import lru_cache
from pathlib import Path

import numpy as np
import pandas as pd

NOMS = ["obj3_sim_modele.ubj", "obj3_sim_parametres.json", "obj3_sim_zones.csv", "obj3_sim_trajets.csv"]


def fichiers_presents(dossier):
    return all((Path(dossier) / n).exists() for n in NOMS)


def xgboost_installe():
    try:
        import xgboost  # noqa: F401
        return True
    except ImportError:
        return False


@lru_cache(maxsize=2)
def _charger(dossier, signature):
    import xgboost as xgb
    d = Path(dossier)
    params = json.loads((d / "obj3_sim_parametres.json").read_text(encoding="utf-8"))
    zones = pd.read_csv(d / "obj3_sim_zones.csv").set_index("zone_id")
    trajets = pd.read_csv(d / "obj3_sim_trajets.csv").set_index(["PULocationID", "DOLocationID"])
    modele = xgb.XGBRegressor()
    modele.load_model(d / "obj3_sim_modele.ubj")
    return params, zones, trajets, modele


def charger(dossier):
    d = Path(dossier)
    signature = tuple((d / n).stat().st_mtime for n in NOMS)
    return _charger(str(d), signature)


def preparer(demandes, params, zones, trajets):
    """demandes : DataFrame avec request_datetime, PULocationID, DOLocationID,
    hvfhs_license_num, temperature, pluie, neige. Renvoie la matrice du modèle (float32)."""
    d = demandes.copy()
    t = pd.to_datetime(d["request_datetime"])
    feries = set(params["feries"])
    d["heure"] = t.dt.hour
    d["jour_semaine"] = t.dt.dayofweek
    d["weekend"] = (d["jour_semaine"] >= 5).astype(int)
    d["est_ferie"] = t.dt.strftime("%Y-%m-%d").isin(feries).astype(int)
    m = params["moyenne"]
    dep = zones.reindex(d["PULocationID"])
    arr = zones.reindex(d["DOLocationID"])
    d["bor_dep"] = dep["arrondissement"].fillna("Inconnu").to_numpy()
    d["type_dep"] = dep["type_zone"].fillna("Inconnu").to_numpy()
    d["bor_arr"] = arr["arrondissement"].fillna("Inconnu").to_numpy()
    d["type_arr"] = arr["type_zone"].fillna("Inconnu").to_numpy()
    te_dep = dep["te_dep"].fillna(m).to_numpy()
    te_arr = arr["te_arr"].fillna(m).to_numpy()
    tr = trajets.reindex(pd.MultiIndex.from_arrays([d["PULocationID"], d["DOLocationID"]]))
    n = tr["nb"].fillna(0).to_numpy()
    a_priori = (te_dep + te_arr) / 2
    lissage = params["lissage"]
    enc = pd.DataFrame({
        "te_dep": te_dep, "te_arr": te_arr,
        "te_trajet": (tr["moyenne"].fillna(0).to_numpy() * n + a_priori * lissage) / (n + lissage),
        "n_trajet": n,
    }, index=d.index)
    X = pd.concat([d[params["nombres"]], enc, pd.get_dummies(d[params["categories"]], dtype="int8")], axis=1)
    return X.reindex(columns=params["colonnes"], fill_value=0).to_numpy(dtype="float32")


def estimer(dossier, depart, arrivee, quand, operateur, temperature=None, pluie=None):
    """Prix estimé d'une demande. Renvoie un dictionnaire prêt pour la page."""
    params, zones, trajets, modele = charger(dossier)
    meteo = params["meteo_mediane"]
    demande = pd.DataFrame([{
        "request_datetime": quand, "PULocationID": int(depart), "DOLocationID": int(arrivee),
        "hvfhs_license_num": operateur,
        "temperature": meteo["temperature"] if temperature is None else float(temperature),
        "pluie": meteo["pluie"] if pluie is None else float(pluie),
        "neige": meteo["neige"],
    }])
    prix = float(modele.predict(preparer(demande, params, zones, trajets))[0])
    cle = (int(depart), int(arrivee))
    vu = trajets.loc[cle] if cle in trajets.index else None
    return {
        "prix": max(prix, 0.0),
        "repere": float(vu["moyenne"]) if vu is not None else None,
        "nb_trajet": int(vu["nb"]) if vu is not None else 0,
        "zone_dep": zones.loc[int(depart)] if int(depart) in zones.index else None,
        "zone_arr": zones.loc[int(arrivee)] if int(arrivee) in zones.index else None,
        "meteo": {"temperature": demande.at[0, "temperature"], "pluie": demande.at[0, "pluie"]},
    }


def liste_zones(dossier):
    params, zones, trajets, modele = charger(dossier)
    z = zones.reset_index()
    z = z[~z["arrondissement"].isin(["Inconnu", "Hors de New York"])]
    return [(int(r.zone_id), f"{r.zone} ({r.arrondissement})")
            for r in z.sort_values(["arrondissement", "zone"]).itertuples()]


def valeur_par_defaut():
    """Jeudi prochain à 16 h, comme l'exemple de l'étape 19 du notebook."""
    aujourd_hui = date.today()
    jours = (3 - aujourd_hui.weekday()) % 7 or 7
    j = date.fromordinal(aujourd_hui.toordinal() + jours)
    return datetime(j.year, j.month, j.day, 16, 0)
