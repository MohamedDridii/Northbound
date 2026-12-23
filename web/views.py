"""The answers of the trained models, as JSON. Each page asks its own model."""
from django.http import JsonResponse
from django.views.decorators.http import require_GET

from ml import demand


MODELS = {
    'demand': lambda q: demand.answer(q['service']),
}


@require_GET
def api(request, model):
    try:
        return JsonResponse(MODELS[model](request.GET))
    except (KeyError, ValueError):
        return JsonResponse({'error': 'bad question'}, status=400)
