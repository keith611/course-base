import unittest

from app.utils.slugify import make_document_slug, make_slug


class DocumentSlugTests(unittest.TestCase):
    def test_short_slug_remains_unchanged(self):
        self.assertEqual(make_document_slug("Clinical Notes", "Nursing"),
                         make_slug("Clinical Notes", "Nursing"))

    def test_long_slugs_fit_and_preserve_distinctions(self):
        title = "Clinical case studies " * 40
        first = make_document_slug(title, "Nursing")
        second = make_document_slug(title, "Midwifery")
        self.assertLessEqual(len(first), 300)
        self.assertNotEqual(first, second)
        self.assertEqual(first, make_document_slug(title, "Nursing"))


if __name__ == "__main__":
    unittest.main()
