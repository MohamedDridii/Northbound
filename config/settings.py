import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent

# Online: set DJANGO_DEBUG=0, DJANGO_SECRET_KEY and DJANGO_ALLOWED_HOSTS (names separated by commas).
DEBUG = os.environ.get('DJANGO_DEBUG', '1') == '1'
SECRET_KEY = 'only-for-local-use' if DEBUG else os.environ['DJANGO_SECRET_KEY']
ALLOWED_HOSTS = [h for h in os.environ.get('DJANGO_ALLOWED_HOSTS', '').split(',') if h]

INSTALLED_APPS = ['django.contrib.staticfiles', 'web']
MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]
# Django's stricter defaults for these two would get in the way of the Power BI sign-in window.
SECURE_CROSS_ORIGIN_OPENER_POLICY = None
SECURE_REFERRER_POLICY = 'strict-origin-when-cross-origin'

ROOT_URLCONF = 'config.urls'
WSGI_APPLICATION = 'config.wsgi.application'
TEMPLATES = [{'BACKEND': 'django.template.backends.django.DjangoTemplates', 'APP_DIRS': True}]
DATABASES = {}  # nothing to store: no accounts, and the models read their own files

LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'America/New_York'
STATIC_URL = '/static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'

ML_DATA_DIR = BASE_DIR / 'ml' / 'shared_data'  # read by ml/shared_prediction.py
