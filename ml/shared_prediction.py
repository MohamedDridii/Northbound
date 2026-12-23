"""Prédiction en direct : le modèle XGBoost v2 appliqué à une course choisie par l'utilisateur.

Les fichiers de data/ml/obj4/prediction/ sont produits une fois par l'étape 8.10 du
notebook (export_prediction_colab.py). Ici, on reconstruit les 14 variables du modèle
à partir de la zone de départ, la zone d'arrivée, la date et l'heure.
"""
import datetime as dt
import json
from functools import lru_cache
from zoneinfo import ZoneInfo

import holidays
import numpy as np
import pandas as pd
import xgboost as xgb
from django import forms
from django.conf import settings

FICHIERS = ["modele.json", "couples.csv", "zones.csv", "demande_habituelle.csv", "prediction_meta.json"]
CAT = ["bor_dep", "bor_arr", "type_dep", "type_arr"]
JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"]
MIN_TRAJETS = 20  # en dessous, la distance du couple n'est plus une médiane observée

# Variables regroupées en facteurs lisibles
FACTEURS = {
    "Historique de partage de ce trajet": ["te_couple", "te_dep", "te_arr"],
    "Distance estimée": ["dist_estimee"],
    "Heure": ["heure"],
    "Jour": ["jour_semaine", "weekend", "est_ferie"],
    "Demande habituelle dans la zone": ["dem30_dep", "dem30_couple"],
    "Arrondissements et types de zone": CAT,
}


def _dossier():
    return settings.ML_DATA_DIR / "prediction"


def disponible():
    return all((_dossier() / f).exists() for f in FICHIERS)


@lru_cache(maxsize=1)
def _charger(signature):
    d = _dossier()
    modele = xgb.Booster()
    modele.load_model(d / "modele.json")
    zones = pd.read_csv(d / "zones.csv", keep_default_na=False).set_index("id")
    for c in ["te_dep", "te_arr"]:
        zones[c] = zones[c].astype(float)
    return {
        "modele": modele,
        "zones": zones,
        "couples": pd.read_csv(d / "couples.csv").set_index(["dep", "arr"]).sort_index(),
        "demande": pd.read_csv(d / "demande_habituelle.csv").set_index(
            ["PULocationID", "jour_semaine", "heure"])["dem30_dep"].to_dict(),
        "meta": json.loads((d / "prediction_meta.json").read_text(encoding="utf-8")),
    }


def charger():
    return _charger(tuple((_dossier() / f).stat().st_mtime for f in FICHIERS))


def meta():
    return charger()["meta"]


def _choix_zones():
    """Zones regroupées par arrondissement, sans les zones inconnues de la TLC."""
    z = charger()["zones"].reset_index()
    z = z[(z["zone"] != "") & ~z["arrondissement"].isin(["", "Unknown", "N/A"]) & (z["id"] < 264)]
    return [("", "Choisir une zone")] + [
        (arr, [(int(r.id), r.zone) for r in g.sort_values("zone").itertuples()])
        for arr, g in z.groupby("arrondissement")]


class CourseForm(forms.Form):
    depart = forms.TypedChoiceField(label="Zone de départ", coerce=int)
    arrivee = forms.TypedChoiceField(label="Zone d'arrivée", coerce=int)
    date = forms.DateField(label="Date", widget=forms.DateInput(format="%Y-%m-%d", attrs={"type": "date"}))
    heure = forms.TypedChoiceField(label="Heure de la demande", coerce=int,
                                   choices=[(h, f"{h} h") for h in range(24)])

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields["depart"].choices = self.fields["arrivee"].choices = _choix_zones()


def valeurs_initiales():
    maintenant = dt.datetime.now(ZoneInfo("America/New_York"))
    return {"date": maintenant.date(), "heure": maintenant.hour}


def est_ferie(jour):
    """Même calendrier que dans le notebook (étape 10)."""
    return jour in holidays.US(years=jour.year)


def _variables(t, dep, arr, jour, heures):
    """Une ligne par heure, avec les mêmes variables qu'à l'entraînement."""
    couple, zd, za = t["couples"].loc[(dep, arr)], t["zones"].loc[dep], t["zones"].loc[arr]
    js = jour.weekday()
    X = pd.DataFrame({"heure": list(heures)})
    X["jour_semaine"], X["weekend"], X["est_ferie"] = js, int(js >= 5), int(est_ferie(jour))
    for c in ["dist_estimee", "te_couple", "dem30_couple"]:
        X[c] = np.float32(couple[c])
    X["te_dep"], X["te_arr"] = np.float32(zd["te_dep"]), np.float32(za["te_arr"])
    X["dem30_dep"] = [np.float32(t["demande"].get((dep, js, h), 0)) for h in heures]
    for c in CAT:
        zone = zd if c.endswith("dep") else za
        X[c] = pd.Categorical([zone[c]] * len(X), categories=t["meta"]["categories"][c])
    return xgb.DMatrix(X[t["meta"]["variables"]], enable_categorical=True)


def predire(depart, arrivee, date, heure):
    t = charger()
    m = t["meta"]
    X = _variables(t, depart, arrivee, date, range(24))
    proba = np.interp(t["modele"].predict(X), m["calibration_x"], m["calibration_y"])
    p = float(proba[heure])

    # Contributions de chaque variable au score de cette course (valeurs de Shapley)
    contrib = t["modele"].predict(X, pred_contribs=True)[heure]
    par_variable = dict(zip(m["variables"], contrib))
    facteurs = [{"nom": nom, "effet": float(sum(par_variable.get(v, 0) for v in variables))}
                for nom, variables in FACTEURS.items()]
    facteurs.sort(key=lambda f: -abs(f["effet"]))
    maxi = max(abs(f["effet"]) for f in facteurs) or 1
    for f in facteurs:
        f["largeur"] = round(abs(f["effet"]) / maxi * 50, 1)
        f["favorable"] = f["effet"] >= 0

    couple = t["couples"].loc[(depart, arrivee)]
    meilleure = int(np.argmax(proba))
    return {
        "proba": p,
        "pct": round(p * 100),
        # Une décimale quand l'arrondi tomberait sur le seuil et contredirait le verdict
        "pct_affiche": f"{p * 100:.1f}".replace(".", ",") if round(p * 100) == round(m["seuil"] * 100) else round(p * 100),
        "partagee": p >= m["seuil"],
        "seuil_pct": round(m["seuil"] * 100),
        "depart": t["zones"].loc[depart, "zone"],
        "arrivee": t["zones"].loc[arrivee, "zone"],
        "quand": f"{JOURS[date.weekday()]} {date:%d/%m/%Y} à {heure} h",
        "distance": float(couple["dist_estimee"]),
        "trajets": int(couple["trajets"]),
        "rare": couple["trajets"] < MIN_TRAJETS,
        "facteurs": facteurs,
        "heures": [round(float(x) * 100, 1) for x in proba],
        "heure": heure,
        "meilleure_heure": meilleure,
        "meilleure_pct": round(float(proba[meilleure]) * 100),
    }
