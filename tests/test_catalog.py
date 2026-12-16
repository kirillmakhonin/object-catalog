import unittest
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from validate import ROOT, read, validate, expand, schema
from jsonschema import ValidationError


class CatalogTests(unittest.TestCase):
    def test_equivalent_indexes(self):
        a=read(ROOT/'catalog.json')
        a.pop('$schema')
        self.assertEqual(a,read(ROOT/'catalog.toml'))
        self.assertEqual(validate(ROOT/'catalog.json'),7)

    def test_variants(self):
        data=read(ROOT/'collections/garage.json')
        a,b=list(expand(data))
        self.assertEqual(a[0],b[0])
        self.assertNotEqual(a[2]['model'],b[2]['model'])
        self.assertNotEqual(a[2]['parameters'],b[2]['parameters'])
        data['items'][0]['variants'][1]['values']['missing']=42
        with self.assertRaises(ValueError):
            list(expand(data))

    def test_bad_surfaces(self):
        data=read(ROOT/'collections/home.json')
        data['items'][1]['placement']['surfaces'][0]['x']=.49
        with self.assertRaises(ValueError):
            list(expand(data))

    def test_ambiguous_source(self):
        data=read(ROOT/'examples/book.toml')
        data['items'][0]['model']['contentUrl']='example.glb'
        with self.assertRaises(ValidationError):
            schema.validate(data)
