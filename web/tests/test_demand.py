from django.test import SimpleTestCase


class Demand(SimpleTestCase):
    def test_same_daily_totals_as_the_notebook(self):
        week = self.client.get('/api/demand', {'service': 'Yellow'}).json()['forecast']['161']
        days = [sum(week[d * 24:d * 24 + 24]) for d in range(7)]
        self.assertEqual(days, [6968, 7410, 7331, 1975, 3895, 3118, 5789])

    def test_bad_question(self):
        for q in ({}, {'service': 'Boat'}):
            self.assertEqual(self.client.get('/api/demand', q).status_code, 400, q)
