from pathlib import Path

import numpy as np
from django.test import SimpleTestCase

from ml import wait


class Wait(SimpleTestCase):
    def test_same_answers_as_the_original_model(self):
        f = np.load(Path(__file__).parent / 'wait_original.npz')  # 5,000 answers of obj5_modele.joblib
        score = wait.score(f['X'])
        np.testing.assert_allclose(score, f['p'])
        np.testing.assert_array_equal(score > .5, f['y'])

    def test_bad_question(self):
        good = {'operator': 'HV0005', 'month': 7}
        self.assertEqual(self.client.get('/api/wait', good).status_code, 200)
        for change in ({'operator': 'X'}, {'month': 13}, {'month': ''}):
            self.assertEqual(self.client.get('/api/wait', good | change).status_code, 400, change)
