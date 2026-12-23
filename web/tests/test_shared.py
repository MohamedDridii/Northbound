import datetime as dt
import random

from django.test import SimpleTestCase

from ml import shared_prediction as hers
from ml.shared_rides import NAMES


class Shared(SimpleTestCase):
    def test_same_answers_as_the_original_function(self):
        pick = random.Random(0)
        zones = [z for _, group in hers._choix_zones()[1:] for z, _ in group]
        for _ in range(100):
            a, b, hour = pick.choice(zones), pick.choice(zones), pick.randrange(24)
            day = dt.date(2025, 1, 1) + dt.timedelta(pick.randrange(700))
            r = hers.predire(a, b, day, hour)
            ours = self.client.get('/api/shared', {'from': a, 'day': day.isoformat()}).json()
            got = ours['chances'][str(b)][hour]
            self.assertAlmostEqual(got, r['proba'] * 100, delta=.11)
            self.assertEqual(got >= 50, r['partagee'])
            self.assertEqual(b in ours['rare'], r['rare'])

    def test_same_factors_as_the_original_function(self):
        pick = random.Random(1)
        zones = [z for _, group in hers._choix_zones()[1:] for z, _ in group]
        for _ in range(20):
            a, b, hour = pick.choice(zones), pick.choice(zones), pick.randrange(24)
            day = dt.date(2025, 1, 1) + dt.timedelta(pick.randrange(700))
            q = {'from': a, 'to': b, 'day': day.isoformat()}
            ours = {name: e[hour] for name, e in self.client.get('/api/shared-factors', q).json()['factors']}
            theirs = {NAMES[f['nom']]: f['effet'] for f in hers.predire(a, b, day, hour)['facteurs']}
            self.assertEqual(ours.keys(), theirs.keys())
            for name in ours:
                self.assertAlmostEqual(ours[name], theirs[name], delta=.001)

    def test_bad_factors_question(self):
        for q in ({}, {'from': 80, 'day': '2026-12-26'}, {'from': 80, 'to': 999, 'day': '2026-12-26'}, {'from': 80, 'to': 79, 'day': 'soon'}):
            self.assertEqual(self.client.get('/api/shared-factors', q).status_code, 400, q)

    def test_bad_question(self):
        for q in ({}, {'from': 999, 'day': '2026-12-26'}, {'from': 80, 'day': 'soon'}):
            self.assertEqual(self.client.get('/api/shared', q).status_code, 400, q)
