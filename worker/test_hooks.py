import unittest

from hooks import VALID_LABELS, classify_section, rank_windows


class RankWindowsTest(unittest.TestCase):
    def test_ranks_without_overlap_and_limits_results(self):
        candidates = [(i * 15, (i + 1) * 15, i / 10, i / 10) for i in range(6)]
        candidates.append((74, 89, 1, 1))
        hooks = rank_windows(90, candidates, 'release')
        self.assertEqual(len(hooks), 4)
        self.assertEqual(hooks[0]['startSec'], 74)
        self.assertTrue(all(a['endSec'] <= b['startSec'] or b['endSec'] <= a['startSec']
                            for i, a in enumerate(hooks) for b in hooks[i + 1:]))
        self.assertEqual(len({hook['id'] for hook in hooks}), 4)
        self.assertTrue(all(hook['lyricLine'] == '' and hook['scores']['lyric'] == 0
                            and hook['scores']['trend'] == 0 and not hook['chosen'] for hook in hooks))
        self.assertTrue(all(hook['label'] in VALID_LABELS for hook in hooks))

    def test_short_audio_and_ties(self):
        hooks = rank_windows(3.2, [(0, 3.2, 0, 0)], 'short')
        self.assertEqual((hooks[0]['startSec'], hooks[0]['endSec']), (0, 3.2))
        self.assertIn(hooks[0]['label'], VALID_LABELS)
        hooks = rank_windows(30, [(15, 30, 1, 1), (0, 15, 1, 1)], 'tie')
        self.assertEqual([h['startSec'] for h in hooks], [0, 15])
        self.assertTrue(all(h['label'] in VALID_LABELS for h in hooks))

    def test_section_label_classification(self):
        self.assertEqual(classify_section(5.0, 180.0, 0.85, 0.85, repetition=0.9), 'verse')
        self.assertEqual(classify_section(60.0, 180.0, 0.98, 0.97, repetition=0.3), 'drop')
        self.assertEqual(classify_section(90.0, 180.0, 0.90, 0.80, repetition=0.85), 'chorus')
        self.assertEqual(classify_section(45.0, 180.0, 0.60, 0.55, repetition=0.80), 'verse')
        self.assertEqual(classify_section(75.0, 180.0, 0.75, 0.70, repetition=0.35), 'pre-chorus')

    def test_rank_windows_produces_diverse_valid_labels(self):
        candidates = [
            (5.0, 20.0, 0.80, 0.75, 0.50),     # early -> verse
            (45.0, 60.0, 0.78, 0.72, 0.30),    # transition -> pre-chorus
            (90.0, 105.0, 0.92, 0.85, 0.90),   # repeated high energy -> chorus
            (130.0, 145.0, 0.99, 0.98, 0.25),  # peak impact, non-repeated -> drop
        ]
        hooks = rank_windows(180.0, candidates, 'diverse')
        labels = [hook['label'] for hook in hooks]
        self.assertTrue(all(label in VALID_LABELS for label in labels))
        self.assertEqual(set(labels), {'drop', 'chorus', 'pre-chorus', 'verse'})


if __name__ == '__main__':
    unittest.main()
