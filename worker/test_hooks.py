import unittest

from hooks import rank_windows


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

    def test_short_audio_and_ties(self):
        hooks = rank_windows(3.2, [(0, 3.2, 0, 0)], 'short')
        self.assertEqual((hooks[0]['startSec'], hooks[0]['endSec']), (0, 3.2))
        hooks = rank_windows(30, [(15, 30, 1, 1), (0, 15, 1, 1)], 'tie')
        self.assertEqual([h['startSec'] for h in hooks], [0, 15])


if __name__ == '__main__':
    unittest.main()
