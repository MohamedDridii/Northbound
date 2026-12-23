from django.urls import path
from django.views.generic import TemplateView

PAGES = ['objectives', 'dashboards', 'about', 'ride-demand', 'tips', 'ride-price', 'shared-rides', 'waiting-time']

MENU = ['home', 'dashboards', 'about']  # every other page belongs to Objectives

def page(name):
    section = name if name in MENU else 'objectives'
    return TemplateView.as_view(template_name=f'web/{name}.html', extra_context={'section': section})

urlpatterns = [path('', page('home'), name='home')]
urlpatterns += [path(f'{p}/', page(p), name=p) for p in PAGES]
