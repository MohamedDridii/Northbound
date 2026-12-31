from django.test import SimpleTestCase

from ml import taxi_share


class TaxiShare(SimpleTestCase):
    def test_same_results_as_the_notebook(self):
        d = taxi_share.month()
        error = (d.predicted - d.part_taxi).abs()
        self.assertEqual(len(d), 27260)
        self.assertEqual(round(error.mean() * 100, 2), 5.86)
        self.assertEqual(round((error * d.n_total).sum() / d.n_total.sum() * 100, 2), 2.38)
        self.assertEqual(taxi_share.score()['leader'], .957)

    def test_answer(self):
        r = self.client.get('/api/taxi-share', {'day': '2025-03-14'}).json()
        self.assertEqual(sorted(set(r['types'].values())), [0, 1, 2, 3, 4])
        for predicted, real in r['zones'].values():
            self.assertEqual([p is None for p in predicted], [x is None for x in real])
            self.assertTrue(all(0 <= v <= 100 for v in predicted + real if v is not None))

    def test_bad_question(self):
        for q in ({}, {'day': '2025-04-01'}, {'day': 'soon'}):
            self.assertEqual(self.client.get('/api/taxi-share', q).status_code, 400, q)
