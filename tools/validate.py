"""Validate a local catalog, including resource hashes and named targets."""
import base64
import hashlib
import json
import struct
import sys
from pathlib import Path
from jsonschema import Draft202012Validator
from catalog_v2 import SCHEMA, parse, expand, unique, require

ROOT = Path(__file__).resolve().parents[1]
Draft202012Validator.check_schema(SCHEMA)
schema = Draft202012Validator(SCHEMA)


def read(path):
    path.resolve().relative_to(ROOT)
    doc=parse(path.read_bytes())
    schema.validate(doc)
    return doc


def resource(path, spec):
    ref=spec.get('contentUrl','')
    if 'base64' in spec or ref.startswith('data:'):
        data=base64.b64decode(spec.get('base64') or ref.split(',',1)[1],validate=True)
    else:
        child=(path.parent/ref).resolve()
        child.relative_to(ROOT)
        data=child.read_bytes()
    digest=hashlib.sha256(data).hexdigest()
    require(spec.get('sha256',digest)==digest, 'Invalid checksum: '+ref[:100])
    return data


def validate(path):
    doc=read(path)
    if doc['type']=='catalog':
        unique(doc['collections'])
        total=0
        for row in doc['collections']:
            child=path.parent/row['path']
            c=read(child)
            require(c['type']=='collection' and c['id']==row['id'], 'Invalid collection reference')
            total+=validate(child)
        return total
    total=0
    for family,variant,p in expand(doc):
        data=resource(path,p['model'])
        magic,v,length,n,kind=struct.unpack_from('<4sIII4s',data)
        require((magic,v,length,kind)==(b'glTF',2,len(data),b'JSON'),'Bad GLB')
        model=json.loads(data[20:20+n])
        require(model['meshes'] and model['scenes'],'Missing mesh or scene')
        require(all('uri' not in r for k in ('buffers','images') for r in model.get(k,[])),'External GLB reference')
        for prop in p['parameters']+p['states']:
            if 'target' in prop:
                key='nodes' if prop['property']=='visible' else 'materials'
                require(any(m.get('name')==prop['target'] for m in model[key]), 'Missing target '+prop['target'])
        for image in p.get('textures',{}).values():
            require(resource(path,image).startswith(b'\x89PNG\r\n\x1a\n'),'Expected PNG')
        total+=1
    return total


if __name__=='__main__':
    for path in sys.argv[1:] or ['catalog.json','catalog.toml']:
        print(path,validate(Path(path).resolve()),'resolved products')
