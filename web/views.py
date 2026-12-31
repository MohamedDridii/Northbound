"""The answers of the trained models, as JSON. Each page asks its own model."""
import math

from django.http import JsonResponse
from django.views.decorators.http import require_GET

from ml import demand
from ml import price
from ml import shared_rides
from ml import taxi_share
from ml import tips
from ml import wait


def number(q, key):
    if not q.get(key):
        return None
    n = float(q[key])
    if not math.isfinite(n):
        raise ValueError(key)
    return n


MODELS = {
    'demand': lambda q: demand.answer(q['service']),
    'tips': lambda q: tips.answer(q['operator']),
    'price': lambda q: price.answer(q['operator'], int(q['from']), q['day'], number(q, 'temperature'), number(q, 'rain')),
    'shared': lambda q: shared_rides.answer(int(q['from']), q['day']),
    'shared-factors': lambda q: shared_rides.factors(int(q['from']), int(q['to']), q['day']),
    'taxi-share': lambda q: taxi_share.answer(q['day']),
    'wait': lambda q: wait.answer(q['operator'], q.get('accessible') == '1', int(q['month'])),
}


@require_GET
def api(request, model):
    try:
        return JsonResponse(MODELS[model](request.GET))
    except (KeyError, ValueError):
        return JsonResponse({'error': 'bad question'}, status=400)
