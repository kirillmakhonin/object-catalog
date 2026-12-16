"""Transport-independent reference reader for Object Catalog 2 (Python 3.11+)."""
import json
import math
import re
from pathlib import Path

SCHEMA = json.loads((Path(__file__).resolve().parents[1]/'schema/catalog.schema.json').read_text())


def require(ok, message):
    if not ok:
        raise ValueError(message)


def check(value, schema=SCHEMA, path='$'):
    """Evaluate the closed subset of 2020-12 used by the bundled schema."""
    if '$ref' in schema:
        return check(value, SCHEMA['$defs'][schema['$ref'].split('/')[-1]], path)
    if schema is SCHEMA:
        require(isinstance(value, dict) and value.get('type') in ('catalog','collection'), 'Unknown document type')
        return check(value, SCHEMA['$defs'][value['type']], path)
    kind = {dict:'object',list:'array',float:'number',int:'number',bool:'boolean',str:'string'}.get(type(value))
    expected = schema.get('type',kind)
    require(kind in (expected if isinstance(expected,list) else [expected]), path+' has the wrong type')
    if 'const' in schema:
        require(value == schema['const'], path+' has the wrong value')
    if 'enum' in schema:
        require(value in schema['enum'], path+' has an unknown value')
    if kind == 'object':
        props = schema.get('properties',{})
        for k in schema.get('required',[]):
            require(k in value, path+' needs '+k)
        if 'oneOf' in schema:
            require(('base64' in value) != ('contentUrl' in value), path+' needs one resource source')
        for k,v in value.items():
            if 'propertyNames' in schema:
                check(k,schema['propertyNames'],path)
            sub = props.get(k,schema.get('additionalProperties'))
            require(sub, path+' has unknown key '+k)
            check(v,sub,path+'.'+k)
    elif kind == 'array':
        require(schema['minItems'] <= len(value) <= schema['maxItems'],path+' has incorrect length')
        for i,v in enumerate(value):
            check(v,schema['items'],f'{path}[{i}]')
    elif kind == 'string':
        require(schema.get('minLength',0)<=len(value)<=schema.get('maxLength',500)
                and re.search(schema.get('pattern',''),value), path+' is invalid')
    elif kind == 'number':
        require(math.isfinite(value) and schema.get('minimum',-math.inf)<=value<=schema.get('maximum',math.inf),
                path+' is out of range')


def parse(raw):
    if raw.lstrip().startswith(b'{'):
        doc=json.loads(raw)
    else:
        import tomllib
        doc=tomllib.loads(raw.decode('utf-8'))
    check(doc)
    return doc


def unique(entries):
    ids=[v['id'] for v in entries]
    require(len(set(ids))==len(ids) and not {'constructor','prototype'}.intersection(ids),'Duplicate or reserved ID')


def validate_field(f, textures):
    t,v=f['type'],f['default']
    if t=='number':
        ok=type(v) in (float,int) and f.get('min',-math.inf)<=v<=f.get('max',math.inf)
    elif t=='boolean':
        ok=type(v) is bool
    elif t=='color':
        ok=isinstance(v,str) and re.fullmatch('#[a-fA-F0-9]{6}',v)
    elif t in ('texture','choice'):
        options=f.get('choices',[])
        ok=v in options and len(options)==len(set(options)) and (t!='texture' or set(options)<=textures.keys())
    else:
        ok=isinstance(v,str)
    prop=f['property']
    types={'map':'texture','color':'color','visible':'boolean','power':'boolean','reverse':'boolean'}
    require(ok and types.get(prop,t)==t, 'Invalid value or binding for '+f['id'])
    require(prop in ('data','reverse') or f.get('target'), 'Missing target for '+f['id'])


def expand(collection):
    """Yield family ID, optional variant ID and a resolved product."""
    unique(collection['items'])
    for product in collection['items']:
        variants=product.get('variants',[])
        unique(variants)
        for variant in variants or [None]:
            item={**product, **(variant or {})}
            item.pop('variants',None)
            overrides=item.pop('values',{})
            if variant:
                item['name']=product['name']+' · '+variant['name']
            fields=[]
            for key in ['parameters','states']:
                item[key]=[{**f,'default':overrides.get(f['id'],f['default'])} for f in product.get(key,[])]
                fields.extend(item[key])
            unique(fields)
            require(overrides.keys() <= {f['id'] for f in item['parameters']},'Unknown variant parameter')
            for f in fields:
                validate_field(f,item.get('textures',{}))
            surfaces=item.get('placement',{}).get('surfaces',[])
            unique(surfaces)
            for s in surfaces:
                require(abs(s['x'])+s['width']/2<=.500001 and abs(s['z'])+s['depth']/2<=.500001,
                        'Surface extends outside object')
            yield product['id'], variant and variant['id'], item
