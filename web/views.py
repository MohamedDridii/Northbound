"""The answers of the trained models, as JSON. Each page asks its own model."""
import math

from django.http import JsonResponse
from django.views.decorators.http import require_GET

from ml import demand
from ml import price


def number(q, key):
    if not q.get(key):
        return None
    n = float(q[key])
    if not math.isfinite(n):
        raise ValueError(key)
    return n


MODELS = {
    'demand': lambda q: demand.answer(q['service']),
    'price': lambda q: price.answer(q['operator'], int(q['from']), q['day'], number(q, 'temperature'), number(q, 'rain')),
}


@require_GET
def api(request, model):
    try:
        return JsonResponse(MODELS[model](request.GET))
    except (KeyError, ValueError):
        return JsonResponse({'error': 'bad question'}, status=400)
