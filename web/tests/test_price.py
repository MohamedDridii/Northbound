from django.test import SimpleTestCase

from ml import price

ASK = {'operator': 'HV0003', 'from': 83, 'day': '2024-03-14', 'temperature': 18.7, 'rain': 0}


class Price(SimpleTestCase):
    def test_same_price_as_the_notebook_example(self):
        r = self.client.get('/api/price', ASK).json()
        self.assertEqual(r['prices']['192'][16], 24.34)

    def test_same_average_error_as_published(self):
        f = price.pd.read_csv(price.DATA / 'obj3_fait_courses.csv')
        f = f[f.mois >= '2025']
        self.assertEqual(round(f.s_ae.sum() / f.n.sum(), 2), 7.15)

    def test_bad_question(self):
        for change in ({'operator': 'X'}, {'from': 999}, {'from': 'a'}, {'day': 'soon'}, {'rain': 'nan'}):
            self.assertEqual(self.client.get('/api/price', ASK | change).status_code, 400, change)
