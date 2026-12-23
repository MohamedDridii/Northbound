from django.contrib.staticfiles import finders
from django.test import SimpleTestCase
from django.urls import reverse

from web.urls import PAGES


class Pages(SimpleTestCase):
    def test_every_page_opens_and_its_files_exist(self):
        for name in ['home', *PAGES]:
            with self.subTest(name):
                r = self.client.get(reverse(name))
                self.assertEqual(r.status_code, 200)
                self.assertContains(r, 'aria-current=page', count=1)
                for part in r.content.decode().split('/static/')[1:]:
                    path = part.split('"')[0].split(')')[0]
                    self.assertIsNotNone(finders.find(path), path)

    def test_power_bi_sign_in_window_is_not_blocked(self):
        r = self.client.get(reverse('dashboards'))
        self.assertNotIn('Cross-Origin-Opener-Policy', r.headers)
