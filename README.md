# Northbound

New York's taxi, Uber and Lyft rides: a 3D city, three Power BI dashboards and trained models anyone can question.

## Run it

```bash
python -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python manage.py runserver
```

Then open http://127.0.0.1:8000. There is no account and no database. Power BI asks for its own sign-in on the dashboards page.

Tests: `.venv/bin/python manage.py test`

## Where things are

- `web/templates/web/`: one file per page; `base.html` holds the menu.
- `web/static/web/`: styles, scripts and images. `film/` holds the films of the 3D city, `wide` for screens and `tall` for phones; `films.js` plays them with the scroll.
- `web/views.py`: sends each page's question to its model.
- `ml/`: the trained models, with the files they need.

| Page | Model | Address |
|---|---|---|
| Ride demand | LightGBM, `ml/demand.py` | `/api/demand` |
| Tips | Gradient boosting (results only), `ml/tips.py` | `/api/tips` |
| Ride price | XGBoost, `ml/price.py` | `/api/price` |
| Shared rides | XGBoost, `ml/shared_rides.py` | `/api/shared`, `/api/shared-factors` |
| Waiting time | Decision tree, `ml/wait.py` | `/api/wait` |
| Taxi share | K-means and XGBoost, `ml/taxi_share.py` | `/api/taxi-share` |

`price_prediction.py` and `shared_prediction.py` prepare the inputs exactly as in training. Do not change them without retraining.

Ride demand forecasts the week after its last known rides. To move it forward, run `python ml/demand.py build DATASET_FOLDER`.

## Before putting it online

Set `DJANGO_DEBUG=0`, `DJANGO_SECRET_KEY` and `DJANGO_ALLOWED_HOSTS`, then run `manage.py collectstatic`.

## Credits

- Trips: New York City Taxi and Limousine Commission trip records, 2024 and 2025.
- Buildings, streets, roofs and parks: the City of New York's 3D building model and aerial photographs. A few recent towers are simplified; facades, light and traffic are simulated.
- New Jersey: Microsoft building footprints, with estimated heights.
