from django.test import SimpleTestCase


class Tips(SimpleTestCase):
    def test_same_results_as_the_notebook(self):
        both = [self.client.get('/api/tips', {'operator': o}).json() for o in ('HV0003', 'HV0005')]
        n, tips, found, yes = (sum(x) for x in zip(*(d['all'] for d in both)))
        self.assertEqual(n, 1193825)
        self.assertEqual((round(found / yes, 3), round(found / tips, 3)), (.254, .655))  # precision, recall
        self.assertEqual(round(2 * found / (yes + tips), 3), .366)  # F1
        for d in both:
            self.assertEqual([sum(d['tip']) + sum(d['none']), sum(d['tip'])], d['all'][:2])
            self.assertEqual([sum(c) for c in zip(*d['zones'].values())], d['all'])

    def test_bad_question(self):
        for q in ({}, {'operator': 'X'}):
            self.assertEqual(self.client.get('/api/tips', q).status_code, 400, q)
